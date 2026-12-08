CREATE TABLE public.reactivation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reactivation_actions_company_idx ON public.reactivation_actions(company_id, customer_id, created_at);
CREATE INDEX reactivation_actions_customer_idx ON public.reactivation_actions(customer_id);
CREATE INDEX promotion_codes_promotion_idx ON public.promotion_codes(promotion_id);
GRANT SELECT ON public.reactivation_actions TO authenticated;
GRANT ALL ON public.reactivation_actions TO service_role;
ALTER TABLE public.reactivation_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipe vê reativações" ON public.reactivation_actions FOR SELECT TO authenticated
USING (is_staff_of(company_id) OR is_admin());

CREATE OR REPLACE FUNCTION public.registrar_reativacao(_company_id uuid, _customer_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NOT (is_owner_of(_company_id) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 IF NOT EXISTS (SELECT 1 FROM memberships WHERE company_id=_company_id AND customer_id=_customer_id) THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 INSERT INTO reactivation_actions(company_id,customer_id,source,created_by) VALUES(_company_id,_customer_id,'whatsapp',auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.resumo_premium(_company_id uuid, _inactive_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE ms timestamptz; me timestamptz; _days int; _fee numeric; _plan text; result jsonb;
BEGIN
 IF NOT (is_owner_of(_company_id) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 SELECT plan, monthly_fee INTO _plan, _fee FROM companies WHERE id=_company_id;
 IF _plan IS DISTINCT FROM 'premium' THEN RAISE EXCEPTION 'Resumo disponível no plano Premium.'; END IF;
 _days := CASE WHEN _inactive_days IN (15,30,60) THEN _inactive_days ELSE 30 END;
 ms := date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo';
 me := (date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 month') AT TIME ZONE 'America/Sao_Paulo';
 WITH eligible AS (
   -- ação só vale se o cliente estava sem comprar há _days dias ou mais naquele momento
   SELECT a.id, a.customer_id, a.created_at FROM reactivation_actions a
   JOIN memberships m ON m.company_id=a.company_id AND m.customer_id=a.customer_id
   WHERE a.company_id=_company_id AND a.created_at >= ms - interval '14 days' AND a.created_at < me
     AND coalesce((SELECT max(t.created_at) FROM transactions t WHERE t.company_id=a.company_id AND t.customer_id=a.customer_id AND t.type='compra' AND t.created_at < a.created_at), m.created_at)
         <= a.created_at - make_interval(days => _days)
 ), firsts AS (
   -- primeira compra no caixa em até 14 dias após cada ação
   SELECT DISTINCT ON (e.id) t.id AS tx_id, t.customer_id, t.amount_reais, t.created_at
   FROM eligible e JOIN transactions t ON t.company_id=_company_id AND t.customer_id=e.customer_id AND t.type='compra'
     AND t.created_at > e.created_at AND t.created_at <= e.created_at + interval '14 days'
   ORDER BY e.id, t.created_at
 ), recovered AS (
   SELECT DISTINCT tx_id, customer_id, amount_reais FROM firsts f WHERE f.created_at >= ms AND f.created_at < me
 )
 SELECT jsonb_build_object(
  'month', to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYYY-MM'),
  'inactiveDays', _days,
  'monthlyFee', CASE WHEN coalesce(_fee,0) > 0 THEN _fee ELSE 147 END,
  'recoveredSales', (SELECT coalesce(sum(amount_reais),0) FROM recovered),
  'returnedCustomers', (SELECT count(DISTINCT customer_id) FROM recovered),
  'redemptions', (SELECT count(*) FROM redemptions WHERE company_id=_company_id AND created_at>=ms AND created_at<me),
  'ranking', coalesce((SELECT jsonb_agg(x ORDER BY x.spent DESC) FROM (
     SELECT t.customer_id AS id, p.full_name AS name, sum(t.amount_reais) AS spent
     FROM transactions t JOIN profiles p ON p.id=t.customer_id
     WHERE t.company_id=_company_id AND t.type='compra' AND t.created_at>=ms AND t.created_at<me
     GROUP BY t.customer_id, p.full_name ORDER BY sum(t.amount_reais) DESC LIMIT 5) x),'[]'::jsonb),
  'inactive', coalesce((SELECT jsonb_agg(jsonb_build_object('id',y.customer_id,'name',y.full_name,'phone',y.phone,'balance',y.points_balance,'lastPurchase',y.last_purchase,'lastContact',y.last_contact) ORDER BY coalesce(y.last_purchase,y.joined)) FROM (
     SELECT m.customer_id,p.full_name,p.phone,m.points_balance,m.created_at AS joined,max(t.created_at) AS last_purchase,
       (SELECT max(a.created_at) FROM reactivation_actions a WHERE a.company_id=_company_id AND a.customer_id=m.customer_id) AS last_contact
     FROM memberships m JOIN profiles p ON p.id=m.customer_id
     LEFT JOIN transactions t ON t.customer_id=m.customer_id AND t.company_id=m.company_id AND t.type='compra'
     WHERE m.company_id=_company_id GROUP BY m.customer_id,p.full_name,p.phone,m.points_balance,m.created_at
     HAVING coalesce(max(t.created_at),m.created_at) < now() - make_interval(days => _days)) y),'[]'::jsonb)
 ) INTO result;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.premiar_cliente(_company_id uuid, _customer_id uuid, _points integer, _reward_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r rewards; codigo text; saldo int;
BEGIN
 IF NOT (is_owner_of(_company_id) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 PERFORM 1 FROM companies WHERE id=_company_id AND plan='premium';
 IF NOT FOUND THEN RAISE EXCEPTION 'Premiar faz parte do plano Premium.'; END IF;
 PERFORM 1 FROM memberships WHERE company_id=_company_id AND customer_id=_customer_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 IF _reward_id IS NULL THEN
  IF _points IS NULL OR _points < 1 OR _points > 10000 THEN RAISE EXCEPTION 'Dê de 1 a 10.000 pontos.'; END IF;
  saldo := _apply_points(_company_id,_customer_id,'premio_ranking',_points,NULL);
  RETURN jsonb_build_object('points',_points,'balance',saldo);
 END IF;
 SELECT * INTO r FROM rewards WHERE id=_reward_id AND company_id=_company_id AND active;
 IF r.id IS NULL THEN RAISE EXCEPTION 'Esse prêmio não está disponível.'; END IF;
 LOOP
  codigo := lpad(floor(random()*10000)::int::text,4,'0');
  EXIT WHEN NOT EXISTS (SELECT 1 FROM redemptions WHERE company_id=_company_id AND status='pendente' AND code=codigo);
 END LOOP;
 INSERT INTO transactions(company_id,customer_id,type,points,created_by) VALUES(_company_id,_customer_id,'premio_ranking',0,auth.uid());
 INSERT INTO redemptions(company_id,customer_id,reward_id,code) VALUES(_company_id,_customer_id,r.id,codigo);
 RETURN jsonb_build_object('reward',r.name,'code',codigo);
END $$;

-- "Quero" numa promoção também conta como ação de reativação
CREATE OR REPLACE FUNCTION public.quero_promocao(_promotion_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p promotions; _code text; _exp timestamptz; _used int; _alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
BEGIN
 IF auth.uid() IS NULL OR NOT is_customer() THEN RAISE EXCEPTION 'Entre como cliente.'; END IF;
 SELECT * INTO p FROM promotions WHERE id=_promotion_id FOR SHARE;
 IF p.id IS NULL OR p.status<>'ativa' OR p.starts_at>now() OR p.ends_at<=now() OR (p.max_uses IS NOT NULL AND p.uses_count>=p.max_uses)
   OR NOT EXISTS (SELECT 1 FROM companies WHERE id=p.company_id AND active AND plan='premium') THEN RAISE EXCEPTION 'Essa promoção não está mais disponível.'; END IF;
 INSERT INTO memberships(customer_id,company_id,points_balance) VALUES(auth.uid(),p.company_id,0) ON CONFLICT(customer_id,company_id) DO NOTHING;
 PERFORM 1 FROM memberships WHERE customer_id=auth.uid() AND company_id=p.company_id FOR UPDATE;
 SELECT code,expires_at INTO _code,_exp FROM promotion_codes WHERE promotion_id=p.id AND customer_id=auth.uid() AND used_at IS NULL LIMIT 1;
 IF _code IS NOT NULL THEN RETURN jsonb_build_object('code',_code,'expires_at',_exp); END IF;
 SELECT count(*) INTO _used FROM promotion_codes WHERE promotion_id=p.id AND customer_id=auth.uid() AND used_at IS NOT NULL;
 IF _used>=p.per_customer_limit THEN RAISE EXCEPTION 'Você já usou essa promoção.'; END IF;
 LOOP
  _code := '';
  FOR i IN 1..6 LOOP _code := _code || substr(_alphabet, 1+floor(random()*length(_alphabet))::int, 1); END LOOP;
  BEGIN
   INSERT INTO promotion_codes(promotion_id,company_id,customer_id,code,expires_at) VALUES(p.id,p.company_id,auth.uid(),_code,p.ends_at);
   EXIT;
  EXCEPTION WHEN unique_violation THEN CONTINUE;
  END;
 END LOOP;
 INSERT INTO reactivation_actions(company_id,customer_id,source,created_by) VALUES(p.company_id,auth.uid(),'promocao',auth.uid());
 RETURN jsonb_build_object('code',_code,'expires_at',p.ends_at);
END $$;

REVOKE EXECUTE ON FUNCTION public.registrar_reativacao(uuid,uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.resumo_premium(uuid,integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.premiar_cliente(uuid,uuid,integer,uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.registrar_reativacao(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resumo_premium(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.premiar_cliente(uuid,uuid,integer,uuid) TO authenticated;
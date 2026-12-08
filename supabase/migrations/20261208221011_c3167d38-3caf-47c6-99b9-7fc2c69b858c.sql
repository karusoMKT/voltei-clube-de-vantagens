CREATE TABLE public.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  kind text NOT NULL,
  discount_type text,
  discount_value numeric,
  gift text,
  buy_qty integer,
  pay_qty integer,
  description text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  max_uses integer,
  per_customer_limit integer NOT NULL DEFAULT 1,
  uses_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'rascunho',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX promotions_company_idx ON public.promotions(company_id, status);
GRANT SELECT ON public.promotions TO authenticated;
GRANT ALL ON public.promotions TO service_role;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver promoções" ON public.promotions FOR SELECT TO authenticated
USING (is_admin() OR is_staff_of(company_id) OR (is_customer() AND status='ativa' AND starts_at<=now() AND ends_at>now()
  AND (max_uses IS NULL OR uses_count<max_uses)
  AND EXISTS (SELECT 1 FROM companies c WHERE c.id=company_id AND c.active)));

CREATE TABLE public.promotion_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id uuid NOT NULL REFERENCES public.promotions(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  used_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, code)
);
CREATE INDEX promotion_codes_customer_idx ON public.promotion_codes(customer_id, promotion_id);
GRANT SELECT ON public.promotion_codes TO authenticated;
GRANT ALL ON public.promotion_codes TO service_role;
ALTER TABLE public.promotion_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver códigos de promoção" ON public.promotion_codes FOR SELECT TO authenticated
USING (customer_id=auth.uid() OR is_staff_of(company_id) OR is_admin());

CREATE OR REPLACE FUNCTION public.salvar_promocao(_company_id uuid, _title text, _kind text, _discount_type text, _discount_value numeric, _gift text, _buy_qty integer, _pay_qty integer, _description text, _starts_at timestamptz, _ends_at timestamptz, _max_uses integer, _per_customer_limit integer, _publish boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _id uuid; _active int;
BEGIN
 IF NOT (is_owner_of(_company_id) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 PERFORM 1 FROM companies WHERE id=_company_id AND plan='premium' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Promoções fazem parte do plano Premium.'; END IF;
 IF _title IS NULL OR length(btrim(_title)) NOT BETWEEN 2 AND 60 THEN RAISE EXCEPTION 'Digite um título de até 60 letras.'; END IF;
 IF _kind NOT IN ('pontos_dobro','desconto','brinde','leve_pague') THEN RAISE EXCEPTION 'Escolha o tipo da promoção.'; END IF;
 IF _kind='desconto' AND (_discount_type NOT IN ('percent','reais') OR _discount_value IS NULL OR _discount_value<=0 OR (_discount_type='percent' AND _discount_value>100) OR _discount_value>100000) THEN RAISE EXCEPTION 'Confira o valor do desconto.'; END IF;
 IF _kind='brinde' AND (_gift IS NULL OR length(btrim(_gift)) NOT BETWEEN 1 AND 80) THEN RAISE EXCEPTION 'Diga qual é o brinde.'; END IF;
 IF _kind='leve_pague' AND (_buy_qty IS NULL OR _pay_qty IS NULL OR _pay_qty<1 OR _buy_qty<=_pay_qty OR _buy_qty>100) THEN RAISE EXCEPTION 'No Leve X Pague Y, o X precisa ser maior que o Y.'; END IF;
 IF length(coalesce(_description,''))>300 THEN RAISE EXCEPTION 'Descrição muito longa.'; END IF;
 IF _starts_at IS NULL OR _ends_at IS NULL OR _ends_at<=_starts_at OR _ends_at<=now() THEN RAISE EXCEPTION 'A data de término precisa ser depois do início e no futuro.'; END IF;
 IF _max_uses IS NOT NULL AND (_max_uses<1 OR _max_uses>1000000) THEN RAISE EXCEPTION 'Limite de usos inválido.'; END IF;
 IF _per_customer_limit IS NULL OR _per_customer_limit<1 OR _per_customer_limit>100 THEN RAISE EXCEPTION 'Limite por cliente inválido.'; END IF;
 IF _publish THEN
  SELECT count(*) INTO _active FROM promotions WHERE company_id=_company_id AND status='ativa' AND ends_at>now() AND (max_uses IS NULL OR uses_count<max_uses);
  IF _active>=3 THEN RAISE EXCEPTION 'Você já tem 3 promoções ativas. Encerre uma para publicar outra.'; END IF;
 END IF;
 INSERT INTO promotions(company_id,title,kind,discount_type,discount_value,gift,buy_qty,pay_qty,description,starts_at,ends_at,max_uses,per_customer_limit,status)
 VALUES(_company_id,btrim(_title),_kind,CASE WHEN _kind='desconto' THEN _discount_type END,CASE WHEN _kind='desconto' THEN _discount_value END,
  CASE WHEN _kind='brinde' THEN btrim(_gift) END,CASE WHEN _kind='leve_pague' THEN _buy_qty END,CASE WHEN _kind='leve_pague' THEN _pay_qty END,
  nullif(btrim(coalesce(_description,'')),''),_starts_at,_ends_at,_max_uses,_per_customer_limit,CASE WHEN _publish THEN 'ativa' ELSE 'rascunho' END)
 RETURNING id INTO _id;
 RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.publicar_promocao(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p promotions; _active int;
BEGIN
 SELECT * INTO p FROM promotions WHERE id=_id;
 IF p.id IS NULL OR NOT (is_owner_of(p.company_id) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta promoção.'; END IF;
 PERFORM 1 FROM companies WHERE id=p.company_id AND plan='premium' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Promoções fazem parte do plano Premium.'; END IF;
 IF p.status<>'rascunho' THEN RAISE EXCEPTION 'Só rascunhos podem ser publicados.'; END IF;
 IF p.ends_at<=now() THEN RAISE EXCEPTION 'Essa promoção já venceu.'; END IF;
 SELECT count(*) INTO _active FROM promotions WHERE company_id=p.company_id AND status='ativa' AND ends_at>now() AND (max_uses IS NULL OR uses_count<max_uses);
 IF _active>=3 THEN RAISE EXCEPTION 'Você já tem 3 promoções ativas. Encerre uma para publicar outra.'; END IF;
 UPDATE promotions SET status='ativa',updated_at=now() WHERE id=_id;
END $$;

CREATE OR REPLACE FUNCTION public.encerrar_promocao(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _company uuid;
BEGIN
 SELECT company_id INTO _company FROM promotions WHERE id=_id;
 IF _company IS NULL OR NOT (is_owner_of(_company) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta promoção.'; END IF;
 UPDATE promotions SET status='encerrada',updated_at=now() WHERE id=_id;
END $$;

CREATE OR REPLACE FUNCTION public.promocoes_vitrine()
RETURNS TABLE(id uuid, company_id uuid, company_name text, title text, kind text, discount_type text, discount_value numeric, gift text, buy_qty integer, pay_qty integer, description text, ends_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT is_customer() THEN RAISE EXCEPTION 'Entre como cliente.'; END IF;
 RETURN QUERY SELECT p.id,p.company_id,c.name,p.title,p.kind,p.discount_type,p.discount_value,p.gift,p.buy_qty,p.pay_qty,p.description,p.ends_at
 FROM promotions p JOIN companies c ON c.id=p.company_id
 WHERE c.active AND c.plan='premium' AND p.status='ativa' AND p.starts_at<=now() AND p.ends_at>now() AND (p.max_uses IS NULL OR p.uses_count<p.max_uses)
 ORDER BY p.ends_at;
END $$;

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
 RETURN jsonb_build_object('code',_code,'expires_at',p.ends_at);
END $$;

CREATE OR REPLACE FUNCTION public.usar_codigo_promocao(_company_id uuid, _customer_id uuid, _code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c promotion_codes; p promotions; _used int;
BEGIN
 IF NOT is_staff_of(_company_id) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 SELECT * INTO c FROM promotion_codes WHERE company_id=_company_id AND code=upper(btrim(coalesce(_code,''))) FOR UPDATE;
 IF c.id IS NULL THEN RAISE EXCEPTION 'Código não encontrado nesta loja.'; END IF;
 IF c.customer_id<>_customer_id THEN RAISE EXCEPTION 'Esse código é de outro cliente.'; END IF;
 IF c.used_at IS NOT NULL THEN RAISE EXCEPTION 'Esse código já foi usado.'; END IF;
 IF c.expires_at<=now() THEN RAISE EXCEPTION 'Esse código venceu.'; END IF;
 SELECT * INTO p FROM promotions WHERE id=c.promotion_id FOR UPDATE;
 IF p.status<>'ativa' OR p.ends_at<=now() OR p.starts_at>now() THEN RAISE EXCEPTION 'Essa promoção foi encerrada.'; END IF;
 IF p.max_uses IS NOT NULL AND p.uses_count>=p.max_uses THEN RAISE EXCEPTION 'Essa promoção esgotou.'; END IF;
 SELECT count(*) INTO _used FROM promotion_codes WHERE promotion_id=p.id AND customer_id=_customer_id AND used_at IS NOT NULL;
 IF _used>=p.per_customer_limit THEN RAISE EXCEPTION 'Esse cliente já usou essa promoção.'; END IF;
 UPDATE promotion_codes SET used_at=now(),used_by=auth.uid() WHERE id=c.id;
 UPDATE promotions SET uses_count=uses_count+1,updated_at=now() WHERE id=p.id;
 RETURN jsonb_build_object('title',p.title,'kind',p.kind,'discount_type',p.discount_type,'discount_value',p.discount_value,'gift',p.gift,'buy_qty',p.buy_qty,'pay_qty',p.pay_qty);
END $$;

CREATE OR REPLACE FUNCTION public.lancar_compra(_company_id uuid, _customer_id uuid, _valor_em_reais numeric)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE pts integer; novo_saldo integer; _first timestamptz; _mult integer := 1;
BEGIN
 IF NOT public.is_staff_of(_company_id) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 IF _valor_em_reais IS NULL OR _valor_em_reais<=0 THEN RAISE EXCEPTION 'Digite um valor maior que zero.'; END IF;
 IF _valor_em_reais>5000 THEN RAISE EXCEPTION 'O valor máximo por compra é R$ 5.000.'; END IF;
 SELECT first_purchase_at INTO _first FROM profiles WHERE id=_customer_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 PERFORM 1 FROM memberships WHERE customer_id=_customer_id AND company_id=_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 IF EXISTS(SELECT 1 FROM transactions WHERE company_id=_company_id AND customer_id=_customer_id AND type='compra' AND created_at>now()-interval '2 minutes') THEN RAISE EXCEPTION 'Essa compra já foi lançada agora há pouco.'; END IF;
 IF EXISTS(SELECT 1 FROM promotions p JOIN companies c ON c.id=p.company_id WHERE p.company_id=_company_id AND c.plan='premium' AND p.kind='pontos_dobro' AND p.status='ativa' AND p.starts_at<=now() AND p.ends_at>now() AND (p.max_uses IS NULL OR p.uses_count<p.max_uses)) THEN _mult := 2; END IF;
 SELECT (floor(_valor_em_reais*points_per_real)::integer)*_mult INTO pts FROM companies WHERE id=_company_id;
 UPDATE memberships SET points_balance=points_balance+pts WHERE customer_id=_customer_id AND company_id=_company_id RETURNING points_balance INTO novo_saldo;
 INSERT INTO transactions(company_id,customer_id,type,amount_reais,points,created_by) VALUES(_company_id,_customer_id,'compra',_valor_em_reais,pts,auth.uid());
 IF _first IS NULL THEN
  UPDATE profiles SET first_purchase_at=now() WHERE id=_customer_id;
  PERFORM public._pagar_indicacao(_company_id,_customer_id);
 END IF;
 RETURN novo_saldo;
END $function$;

CREATE OR REPLACE FUNCTION public.admin_excluir_empresa(_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Somente o admin pode excluir empresas.'; END IF;
  PERFORM 1 FROM companies WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada.'; END IF;
  DELETE FROM promotion_codes WHERE company_id = _id;
  DELETE FROM promotions WHERE company_id = _id;
  DELETE FROM redemptions WHERE company_id = _id;
  DELETE FROM transactions WHERE company_id = _id;
  DELETE FROM photo_submissions WHERE company_id = _id;
  DELETE FROM satisfaction_responses WHERE company_id = _id;
  DELETE FROM rewards WHERE company_id = _id;
  DELETE FROM memberships WHERE company_id = _id;
  DELETE FROM user_roles WHERE company_id = _id AND role IN ('dono','funcionario');
  DELETE FROM companies WHERE id = _id;
END $function$;

REVOKE EXECUTE ON FUNCTION public.salvar_promocao(uuid,text,text,text,numeric,text,integer,integer,text,timestamptz,timestamptz,integer,integer,boolean) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.publicar_promocao(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.encerrar_promocao(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.promocoes_vitrine() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.quero_promocao(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.usar_codigo_promocao(uuid,uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.salvar_promocao(uuid,text,text,text,numeric,text,integer,integer,text,timestamptz,timestamptz,integer,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publicar_promocao(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.encerrar_promocao(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.promocoes_vitrine() TO authenticated;
GRANT EXECUTE ON FUNCTION public.quero_promocao(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.usar_codigo_promocao(uuid,uuid,text) TO authenticated;
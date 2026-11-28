CREATE TABLE public.customer_invite_codes (
 customer_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{8}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.customer_invite_codes TO authenticated;
GRANT ALL ON public.customer_invite_codes TO service_role;
ALTER TABLE public.customer_invite_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cliente consulta seu convite universal" ON public.customer_invite_codes FOR SELECT TO authenticated USING (customer_id = auth.uid() OR public.is_admin());
INSERT INTO public.customer_invite_codes(customer_id,code,created_at)
 SELECT DISTINCT ON (referrer_id) referrer_id,code,created_at FROM public.referral_codes ORDER BY referrer_id,created_at,code;

ALTER TABLE public.referrals ALTER COLUMN company_id DROP NOT NULL;
ALTER TABLE public.referrals DROP CONSTRAINT referrals_company_id_fkey;
ALTER TABLE public.referrals ADD CONSTRAINT referrals_company_id_fkey FOREIGN KEY(company_id) REFERENCES public.companies(id) ON DELETE SET NULL;
ALTER TABLE public.referrals ADD CONSTRAINT referrals_referred_global_key UNIQUE(referred_id);
ALTER TABLE public.referrals ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN first_purchase_at timestamptz;
UPDATE public.profiles p SET first_purchase_at = t.first_purchase FROM (SELECT customer_id,min(created_at) AS first_purchase FROM public.transactions WHERE type='compra' GROUP BY customer_id) t WHERE p.id=t.customer_id;

CREATE OR REPLACE FUNCTION public.guard_referral_profile_marker() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND NEW.first_purchase_at IS DISTINCT FROM OLD.first_purchase_at THEN RAISE EXCEPTION 'A primeira compra só pode ser registrada pelo caixa.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_referral_profile_marker() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_referral_profile_marker BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_referral_profile_marker();

CREATE OR REPLACE FUNCTION public.meu_codigo_indicacao(_company_id uuid DEFAULT NULL) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _code text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_customer() THEN RAISE EXCEPTION 'Entre como cliente.'; END IF;
 PERFORM 1 FROM profiles WHERE id=auth.uid() FOR UPDATE;
 SELECT code INTO _code FROM customer_invite_codes WHERE customer_id=auth.uid();
 IF _code IS NOT NULL THEN RETURN _code; END IF;
 LOOP
  _code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  IF EXISTS(SELECT 1 FROM referral_codes WHERE code=_code) THEN CONTINUE; END IF;
  BEGIN
   INSERT INTO customer_invite_codes(customer_id,code) VALUES(auth.uid(),_code);
   RETURN _code;
  EXCEPTION WHEN unique_violation THEN
   SELECT code INTO _code FROM customer_invite_codes WHERE customer_id=auth.uid();
   IF _code IS NOT NULL THEN RETURN _code; END IF;
  END;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.aceitar_indicacao(_code text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _referrer uuid; _existing uuid; _first timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_customer() THEN RAISE EXCEPTION 'Entre como cliente.'; END IF;
 SELECT customer_id INTO _referrer FROM customer_invite_codes WHERE code=upper(btrim(_code));
 IF _referrer IS NULL THEN SELECT referrer_id INTO _referrer FROM referral_codes WHERE code=upper(btrim(_code)); END IF;
 IF _referrer IS NULL OR NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_referrer AND role='cliente') THEN RAISE EXCEPTION 'Convite inválido.'; END IF;
 IF _referrer=auth.uid() THEN RAISE EXCEPTION 'Você não pode usar seu próprio convite.'; END IF;
 SELECT first_purchase_at INTO _first FROM profiles WHERE id=auth.uid() FOR UPDATE;
 IF _first IS NOT NULL OR EXISTS(SELECT 1 FROM transactions WHERE customer_id=auth.uid() AND type='compra') THEN RAISE EXCEPTION 'O convite vale só para quem ainda não comprou no Voltei.'; END IF;
 SELECT referrer_id INTO _existing FROM referrals WHERE referred_id=auth.uid();
 IF _existing IS NOT NULL AND _existing<>_referrer THEN RAISE EXCEPTION 'Você já usou outro convite.'; END IF;
 INSERT INTO referrals(company_id,referrer_id,referred_id) VALUES(NULL,_referrer,auth.uid()) ON CONFLICT(referred_id) DO NOTHING;
 RETURN _referrer;
END $$;

CREATE OR REPLACE FUNCTION public._pagar_indicacao(_company uuid,_customer uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r referrals%ROWTYPE; _pts integer;
BEGIN
 SELECT * INTO _r FROM referrals WHERE referred_id=_customer AND status='pendente' FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT referral_points INTO _pts FROM companies WHERE id=_company;
 INSERT INTO memberships(customer_id,company_id,points_balance) VALUES(_r.referrer_id,_company,0) ON CONFLICT(customer_id,company_id) DO NOTHING;
 UPDATE referrals SET company_id=_company,status='concluida',points_awarded=coalesce(_pts,0),completed_at=now(),updated_at=now() WHERE id=_r.id;
 IF coalesce(_pts,0)>0 THEN PERFORM public._apply_points(_company,_r.referrer_id,'indicacao',_pts,NULL); END IF;
END $$;
REVOKE ALL ON FUNCTION public._pagar_indicacao(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.lancar_compra(_company_id uuid,_customer_id uuid,_valor_em_reais numeric) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pts integer; novo_saldo integer; _first timestamptz;
BEGIN
 IF NOT public.is_staff_of(_company_id) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 IF _valor_em_reais IS NULL OR _valor_em_reais<=0 THEN RAISE EXCEPTION 'Digite um valor maior que zero.'; END IF;
 IF _valor_em_reais>5000 THEN RAISE EXCEPTION 'O valor máximo por compra é R$ 5.000.'; END IF;
 SELECT first_purchase_at INTO _first FROM profiles WHERE id=_customer_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 PERFORM 1 FROM memberships WHERE customer_id=_customer_id AND company_id=_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Não achamos esse cliente no clube.'; END IF;
 IF EXISTS(SELECT 1 FROM transactions WHERE company_id=_company_id AND customer_id=_customer_id AND type='compra' AND created_at>now()-interval '2 minutes') THEN RAISE EXCEPTION 'Essa compra já foi lançada agora há pouco.'; END IF;
 SELECT floor(_valor_em_reais*points_per_real)::integer INTO pts FROM companies WHERE id=_company_id;
 UPDATE memberships SET points_balance=points_balance+pts WHERE customer_id=_customer_id AND company_id=_company_id RETURNING points_balance INTO novo_saldo;
 INSERT INTO transactions(company_id,customer_id,type,amount_reais,points,created_by) VALUES(_company_id,_customer_id,'compra',_valor_em_reais,pts,auth.uid());
 IF _first IS NULL THEN
  UPDATE profiles SET first_purchase_at=now() WHERE id=_customer_id;
  PERFORM public._pagar_indicacao(_company_id,_customer_id);
 END IF;
 RETURN novo_saldo;
END $$;
REVOKE ALL ON FUNCTION public.meu_codigo_indicacao(uuid),public.aceitar_indicacao(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.meu_codigo_indicacao(uuid),public.aceitar_indicacao(text) TO authenticated;
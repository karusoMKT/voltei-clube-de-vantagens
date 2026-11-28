ALTER TABLE public.companies DROP CONSTRAINT companies_google_review_points_check;
ALTER TABLE public.companies ADD CONSTRAINT companies_google_review_points_check CHECK (google_review_points >= 0);
ALTER TABLE public.companies DROP CONSTRAINT companies_referral_points_check;
ALTER TABLE public.companies ADD CONSTRAINT companies_referral_points_check CHECK (referral_points >= 0);
CREATE OR REPLACE FUNCTION public.validate_photo_points() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.points_photo < 0 THEN RAISE EXCEPTION 'Os pontos por foto não podem ser negativos.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_photo_points() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.salvar_pontos_acoes(_company_id uuid, _photo integer, _survey integer, _referral integer, _rate numeric, _url text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.companies;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.is_owner_of(_company_id) OR public.is_admin()) THEN RAISE EXCEPTION 'Sem permissão para configurar esta loja.'; END IF;
 SELECT * INTO c FROM public.companies WHERE id=_company_id FOR UPDATE;
 IF NOT FOUND OR NOT c.active THEN RAISE EXCEPTION 'Esta loja não está ativa.'; END IF;
 IF _photo IS NULL OR _survey IS NULL OR _referral IS NULL OR _photo<0 OR _survey<0 OR _referral<0 THEN RAISE EXCEPTION 'Use pontos inteiros maiores ou iguais a zero.'; END IF;
 IF _rate IS NULL OR _rate::text IN ('NaN','Infinity','-Infinity') OR _rate<0 OR _rate>1000 THEN RAISE EXCEPTION 'Use de zero a 1.000 pontos por real.'; END IF;
 IF NULLIF(btrim(_url),'') IS NOT NULL AND (length(_url)>2048 OR btrim(_url) !~ '^https://(g\.page|maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)?google\.(com|com\.br))(/|\?|$)') THEN RAISE EXCEPTION 'Digite um link HTTPS válido do Google.'; END IF;
 IF c.plan<>'premium' AND (_photo<>c.points_photo OR _survey<>c.google_review_points OR NULLIF(btrim(_url),'') IS DISTINCT FROM c.google_review_url) THEN RAISE EXCEPTION 'Foto e pesquisa estão disponíveis apenas no plano Premium.'; END IF;
 UPDATE public.companies SET points_photo=_photo,google_review_points=_survey,referral_points=_referral,points_per_real=_rate,google_review_url=NULLIF(btrim(_url),'') WHERE id=_company_id;
END $$;
REVOKE ALL ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.salvar_configuracao_pesquisa(_company_id uuid, _url text, _points integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.is_owner_of(_company_id) OR public.is_admin()) THEN RAISE EXCEPTION 'Sem permissão para configurar esta loja.'; END IF;
 PERFORM 1 FROM public.companies WHERE id=_company_id AND active AND plan='premium' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Disponível apenas no plano Premium de uma loja ativa.'; END IF;
 IF _points IS NULL OR _points<0 THEN RAISE EXCEPTION 'Use pontos inteiros maiores ou iguais a zero.'; END IF;
 IF NULLIF(btrim(_url),'') IS NOT NULL AND (length(_url)>2048 OR btrim(_url) !~ '^https://(g\.page|maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)?google\.(com|com\.br))(/|\?|$)') THEN RAISE EXCEPTION 'Digite um link HTTPS válido do Google.'; END IF;
 UPDATE public.companies SET google_review_url=NULLIF(btrim(_url),''),google_review_points=_points WHERE id=_company_id;
END $$;
CREATE OR REPLACE FUNCTION public.salvar_regra_pontos(_company_id uuid, _points_per_real numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT (public.is_owner_of(_company_id) OR public.is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 IF _points_per_real IS NULL OR _points_per_real::text IN ('NaN','Infinity','-Infinity') OR _points_per_real<0 OR _points_per_real>1000 THEN RAISE EXCEPTION 'Use de zero a 1.000 pontos por real.'; END IF;
 UPDATE public.companies SET points_per_real=_points_per_real WHERE id=_company_id;
END $$;
CREATE OR REPLACE FUNCTION public._pagar_indicacao(_company uuid, _customer uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _r referrals%ROWTYPE; _pts integer;
BEGIN
 SELECT * INTO _r FROM referrals WHERE referred_id=_customer AND status='pendente' FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT referral_points INTO _pts FROM companies WHERE id=_company FOR SHARE;
 INSERT INTO memberships(customer_id,company_id,points_balance) VALUES(_r.referrer_id,_company,0) ON CONFLICT(customer_id,company_id) DO NOTHING;
 UPDATE referrals SET company_id=_company,status='concluida',points_awarded=coalesce(_pts,0),completed_at=now(),updated_at=now() WHERE id=_r.id;
 PERFORM public._apply_points(_company,_r.referrer_id,'indicacao',coalesce(_pts,0),NULL);
END $$;
REVOKE ALL ON FUNCTION public._pagar_indicacao(uuid,uuid) FROM PUBLIC,anon,authenticated;
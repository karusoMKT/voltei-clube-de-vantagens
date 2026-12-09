-- @ do Instagram da loja: exibido na instrução de envio de print do cliente.
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS instagram text;
ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_instagram_chk;
ALTER TABLE public.companies ADD CONSTRAINT companies_instagram_chk CHECK (instagram IS NULL OR instagram ~ '^@[a-z0-9._]{1,30}$');

-- Versão anterior da função de configuração (sem o @ da loja).
DROP FUNCTION IF EXISTS public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text);
DROP FUNCTION IF EXISTS private.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text);

CREATE OR REPLACE FUNCTION private.salvar_pontos_acoes(_company_id uuid, _photo integer, _survey integer, _referral integer, _rate numeric, _url text, _instagram text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.companies;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.is_owner_of(_company_id) OR public.is_admin()) THEN RAISE EXCEPTION 'Sem permissão para configurar esta loja.'; END IF;
  SELECT * INTO c FROM public.companies WHERE id=_company_id FOR UPDATE;
  IF NOT FOUND OR NOT c.active THEN RAISE EXCEPTION 'Esta loja não está ativa.'; END IF;
  IF _photo IS NULL OR _survey IS NULL OR _referral IS NULL OR _photo<0 OR _survey<0 OR _referral<0 THEN RAISE EXCEPTION 'Use pontos inteiros maiores ou iguais a zero.'; END IF;
  IF _rate IS NULL OR _rate::text IN ('NaN','Infinity','-Infinity') OR _rate<0 OR _rate>1000 THEN RAISE EXCEPTION 'Use de zero a 1.000 pontos por real.'; END IF;
  IF NULLIF(btrim(_url),'') IS NOT NULL AND (length(_url)>2048 OR btrim(_url) !~ '^https://(g\.page|maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)?google\.(com|com\.br))(/|\?|$)') THEN RAISE EXCEPTION 'Digite um link HTTPS válido do Google.'; END IF;
  IF NULLIF(lower(btrim(_instagram)),'') IS NOT NULL AND lower(btrim(_instagram)) !~ '^@[a-z0-9._]{1,30}$' THEN RAISE EXCEPTION 'Digite o @ do Instagram da loja, só letras, números, ponto ou _.'; END IF;
  IF c.plan<>'premium' AND (_photo<>c.points_photo OR _survey<>c.google_review_points OR NULLIF(btrim(_url),'') IS DISTINCT FROM c.google_review_url) THEN RAISE EXCEPTION 'Foto e pesquisa estão disponíveis apenas no plano Premium.'; END IF;
  UPDATE public.companies
     SET points_photo=_photo, google_review_points=_survey, referral_points=_referral, points_per_real=_rate,
         google_review_url=NULLIF(btrim(_url),''), instagram=NULLIF(lower(btrim(_instagram)),'')
   WHERE id=_company_id;
END $$;

CREATE OR REPLACE FUNCTION public.salvar_pontos_acoes(_company_id uuid, _photo integer, _survey integer, _referral integer, _rate numeric, _url text, _instagram text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.salvar_pontos_acoes(_company_id,_photo,_survey,_referral,_rate,_url,_instagram); $$;
REVOKE ALL ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text,text) TO authenticated;
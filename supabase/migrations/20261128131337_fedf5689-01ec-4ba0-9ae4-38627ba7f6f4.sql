CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
ALTER FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text) SET SCHEMA private;
CREATE FUNCTION public.salvar_pontos_acoes(_company_id uuid,_photo integer,_survey integer,_referral integer,_rate numeric,_url text) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.salvar_pontos_acoes(_company_id,_photo,_survey,_referral,_rate,_url); $$;
REVOKE ALL ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.salvar_pontos_acoes(uuid,integer,integer,integer,numeric,text) TO authenticated;
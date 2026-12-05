UPDATE public.companies SET plan = 'premium', monthly_fee = 147 WHERE plan = 'pro';
UPDATE public.companies SET monthly_fee = CASE plan WHEN 'basic' THEN 97 WHEN 'premium' THEN 147 END WHERE plan IN ('basic', 'premium');
ALTER TABLE public.companies DROP CONSTRAINT companies_plan_check;
ALTER TABLE public.companies ADD CONSTRAINT companies_plan_check CHECK (plan IN ('basic','premium'));

-- Retain existing admin authentication, validation, and function grants.
DO $$
DECLARE signature regprocedure; definition text;
BEGIN
 FOREACH signature IN ARRAY ARRAY[
  'public.admin_criar_empresa(text,text,text,numeric)'::regprocedure,
  'public.admin_editar_empresa(uuid,text,text,text,numeric,text,text,boolean,text)'::regprocedure
 ] LOOP
  definition := pg_get_functiondef(signature);
  IF position('''basic'',''pro'',''premium''' IN definition) = 0 THEN
   RAISE EXCEPTION 'Expected plan validation not found in %', signature;
  END IF;
  definition := replace(definition, '''basic'',''pro'',''premium''', '''basic'',''premium''');
  EXECUTE definition;
 END LOOP;
 definition := pg_get_functiondef('public.enforce_rewards_plan()'::regprocedure);
 EXECUTE replace(definition, 'plano Profissional', 'plano Premium');
END $$;

CREATE OR REPLACE FUNCTION public.company_plan_allows(_company uuid, _feature text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT EXISTS (
  SELECT 1 FROM public.companies c WHERE c.id = _company AND
   CASE _feature
    WHEN 'rewards' THEN c.plan = 'premium'
    WHEN 'calculator' THEN c.plan = 'premium'
    WHEN 'premium' THEN c.plan = 'premium'
    ELSE false
   END
 );
$$;
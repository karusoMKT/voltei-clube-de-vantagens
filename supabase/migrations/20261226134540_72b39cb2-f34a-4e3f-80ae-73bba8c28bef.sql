REVOKE ALL ON TABLE public.company_owners FROM anon, authenticated;
GRANT SELECT ON TABLE public.company_owners TO authenticated;
GRANT ALL ON TABLE public.company_owners TO service_role;
ALTER TABLE public.companies ADD COLUMN billing_type text NOT NULL DEFAULT 'primary';
ALTER TABLE public.companies ADD CONSTRAINT companies_billing_type_check CHECK (billing_type IN ('primary','additional'));

-- Lojas atuais: a mais antiga de cada dono é a principal; as demais viram unidade adicional.
UPDATE public.companies c SET billing_type = 'additional'
WHERE EXISTS (
  SELECT 1 FROM public.company_owners o
  JOIN public.company_owners o2 ON o2.user_id = o.user_id AND o2.company_id <> o.company_id
  JOIN public.companies c2 ON c2.id = o2.company_id
  WHERE o.company_id = c.id AND (c2.created_at, c2.id) < (c.created_at, c.id)
);

CREATE OR REPLACE FUNCTION private.admin_vincular_dono(_user_id uuid, _company_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE _linked integer;
BEGIN
 IF NOT private.is_admin() THEN RAISE EXCEPTION 'Somente o admin pode vincular lojas.'; END IF;
 PERFORM 1 FROM public.companies WHERE id=_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada.'; END IF;
 PERFORM 1 FROM public.user_roles WHERE user_id=_user_id AND role='dono' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Escolha um perfil de dono existente.'; END IF;
 INSERT INTO public.company_owners(user_id,company_id) VALUES(_user_id,_company_id) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS _linked = ROW_COUNT;
 -- Dono que já tem outra loja: a nova unidade paga só a taxa de manutenção.
 IF _linked > 0 AND EXISTS (SELECT 1 FROM public.company_owners o WHERE o.user_id=_user_id AND o.company_id<>_company_id) THEN
  UPDATE public.companies SET billing_type='additional' WHERE id=_company_id;
 END IF;
 UPDATE public.user_roles SET company_id=_company_id WHERE user_id=_user_id AND company_id IS NULL;
END $function$;

CREATE FUNCTION private.admin_definir_cobranca(_id uuid, _billing_type text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT private.is_admin() THEN RAISE EXCEPTION 'Somente o admin pode alterar a cobrança.'; END IF;
 IF _billing_type IS NULL OR _billing_type NOT IN ('primary','additional') THEN RAISE EXCEPTION 'Tipo de cobrança inválido.'; END IF;
 UPDATE public.companies SET billing_type=_billing_type WHERE id=_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada.'; END IF;
END $function$;
REVOKE ALL ON FUNCTION private.admin_definir_cobranca(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_definir_cobranca(uuid, text) TO authenticated, service_role;

CREATE FUNCTION public.admin_definir_cobranca(_id uuid, _billing_type text)
 RETURNS void
 LANGUAGE sql
 SECURITY INVOKER
 SET search_path TO ''
AS $w$ select private.admin_definir_cobranca($1, $2); $w$;
REVOKE ALL ON FUNCTION public.admin_definir_cobranca(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_definir_cobranca(uuid, text) TO authenticated, service_role;
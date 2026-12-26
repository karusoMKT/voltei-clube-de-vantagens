CREATE TABLE public.company_owners (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
 role text NOT NULL DEFAULT 'owner' CHECK (role = 'owner'),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, company_id)
);
GRANT SELECT ON public.company_owners TO authenticated;
GRANT ALL ON public.company_owners TO service_role;
ALTER TABLE public.company_owners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dono consulta vínculos e admin consulta todos" ON public.company_owners FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR private.is_admin());
CREATE INDEX company_owners_company_idx ON public.company_owners(company_id);
CREATE FUNCTION private.touch_company_owner() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER touch_company_owner BEFORE UPDATE ON public.company_owners FOR EACH ROW EXECUTE FUNCTION private.touch_company_owner();
INSERT INTO public.company_owners(user_id,company_id) SELECT user_id,company_id FROM public.user_roles WHERE role='dono' AND company_id IS NOT NULL ON CONFLICT DO NOTHING;
CREATE FUNCTION private.sync_legacy_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF NEW.role='dono' AND NEW.company_id IS NOT NULL THEN
  INSERT INTO public.company_owners(user_id,company_id) VALUES(NEW.user_id,NEW.company_id) ON CONFLICT DO NOTHING;
 ELSIF NEW.role <> 'dono' THEN DELETE FROM public.company_owners WHERE user_id=NEW.user_id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.sync_legacy_owner() FROM public,anon,authenticated;
CREATE TRIGGER sync_legacy_owner AFTER INSERT OR UPDATE OF role,company_id ON public.user_roles FOR EACH ROW EXECUTE FUNCTION private.sync_legacy_owner();
CREATE OR REPLACE FUNCTION private.is_owner_of(_company uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.company_owners o JOIN public.user_roles r ON r.user_id=o.user_id AND r.role='dono' WHERE o.user_id=auth.uid() AND o.company_id=_company)
$$;
CREATE OR REPLACE FUNCTION private.is_staff_of(_company uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.is_owner_of(_company) OR EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role='funcionario' AND company_id=_company)
$$;
CREATE FUNCTION private.admin_vincular_dono(_user_id uuid,_company_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.is_admin() THEN RAISE EXCEPTION 'Somente o admin pode vincular lojas.'; END IF;
 PERFORM 1 FROM public.companies WHERE id=_company_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada.'; END IF;
 PERFORM 1 FROM public.user_roles WHERE user_id=_user_id AND role='dono' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Escolha um perfil de dono existente.'; END IF;
 INSERT INTO public.company_owners(user_id,company_id) VALUES(_user_id,_company_id) ON CONFLICT DO NOTHING;
 UPDATE public.user_roles SET company_id=_company_id WHERE user_id=_user_id AND company_id IS NULL;
END $$;
CREATE FUNCTION public.admin_vincular_dono(_user_id uuid,_company_id uuid) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.admin_vincular_dono($1,$2); $$;
REVOKE ALL ON FUNCTION private.admin_vincular_dono(uuid,uuid),public.admin_vincular_dono(uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION private.admin_vincular_dono(uuid,uuid),public.admin_vincular_dono(uuid,uuid) TO authenticated,service_role;
CREATE FUNCTION private.admin_buscar_donos(_query text DEFAULT '') RETURNS TABLE(user_id uuid,full_name text,email text,phone text,unit_count bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.is_admin() THEN RAISE EXCEPTION 'Somente o admin pode consultar donos.'; END IF;
 RETURN QUERY SELECT r.user_id,p.full_name,u.email::text,p.phone,(SELECT count(*) FROM public.company_owners o WHERE o.user_id=r.user_id)
 FROM public.user_roles r JOIN public.profiles p ON p.id=r.user_id JOIN auth.users u ON u.id=r.user_id
 WHERE r.role='dono' AND (coalesce(p.full_name,'') ILIKE '%'||left(btrim(_query),100)||'%' OR coalesce(u.email,'') ILIKE '%'||left(btrim(_query),100)||'%' OR coalesce(p.phone,'') ILIKE '%'||left(btrim(_query),100)||'%')
 ORDER BY p.full_name,r.user_id LIMIT 30;
END $$;
CREATE FUNCTION public.admin_buscar_donos(_query text DEFAULT '') RETURNS TABLE(user_id uuid,full_name text,email text,phone text,unit_count bigint) LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM private.admin_buscar_donos($1); $$;
REVOKE ALL ON FUNCTION private.admin_buscar_donos(text),public.admin_buscar_donos(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION private.admin_buscar_donos(text),public.admin_buscar_donos(text) TO authenticated,service_role;
DO $$ DECLARE _def text; BEGIN
 SELECT pg_get_functiondef('public.notify_member_milestone()'::regprocedure) INTO _def;
 IF position('from public.user_roles r' in _def)=0 THEN RAISE EXCEPTION 'unexpected milestone function'; END IF;
 _def:=replace(_def,'from public.user_roles r','from public.company_owners r join public.user_roles ur on ur.user_id=r.user_id and ur.role=''dono''');
 _def:=replace(_def,'r.role = ''dono''','r.role = ''owner'''); EXECUTE _def;
 SELECT pg_get_functiondef('public.gerar_resumos_semanais()'::regprocedure) INTO _def;
 IF position('join public.user_roles r on r.company_id' in _def)=0 THEN RAISE EXCEPTION 'unexpected weekly function'; END IF;
 _def:=replace(_def,'join public.user_roles r on r.company_id','join public.company_owners r on r.company_id');
 _def:=replace(_def,'r.role = ''dono''','r.role = ''owner'' AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=r.user_id AND ur.role=''dono'')'); EXECUTE _def;
 SELECT pg_get_functiondef('private.admin_excluir_empresa(uuid)'::regprocedure) INTO _def;
 IF position('DELETE FROM user_roles WHERE company_id = _id AND role IN (''dono'',''funcionario'');' in _def)=0 THEN RAISE EXCEPTION 'unexpected deletion function'; END IF;
 _def:=replace(_def,'DELETE FROM user_roles WHERE company_id = _id AND role IN (''dono'',''funcionario'');', 'DELETE FROM public.company_owners WHERE company_id = _id;
 UPDATE public.user_roles r SET company_id=(SELECT o.company_id FROM public.company_owners o WHERE o.user_id=r.user_id ORDER BY o.created_at,o.company_id LIMIT 1) WHERE r.company_id=_id AND r.role=''dono'';
 DELETE FROM public.user_roles WHERE company_id=_id AND role=''funcionario'';'); EXECUTE _def;
END $$;
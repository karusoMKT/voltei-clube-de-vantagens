ALTER TABLE public.rewards ADD COLUMN IF NOT EXISTS image_url text;

CREATE OR REPLACE FUNCTION public.definir_imagem_premio(_reward_id uuid, _url text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE company uuid;
BEGIN
 SELECT company_id INTO company FROM rewards WHERE id=_reward_id;
 IF company IS NULL OR NOT (is_owner_of(company) OR is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a este prêmio.'; END IF;
 _url := nullif(btrim(coalesce(_url,'')),'');
 IF _url IS NOT NULL AND _url !~ ('^https://qetuwkkscjjzfsjlfpuw\.supabase\.co/storage/v1/object/public/reward-images/' || company::text || '/[0-9a-f-]+\.(jpg|png|webp)$') THEN RAISE EXCEPTION 'Foto do prêmio inválida.'; END IF;
 UPDATE rewards SET image_url=_url WHERE id=_reward_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.definir_imagem_premio(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.definir_imagem_premio(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_read_reward_image(_folder text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT EXISTS (SELECT 1 FROM companies c WHERE c.id::text=_folder AND (is_admin() OR is_staff_of(c.id)
   OR (c.active AND EXISTS (SELECT 1 FROM memberships m WHERE m.company_id=c.id AND m.customer_id=auth.uid()))));
$$;
CREATE OR REPLACE FUNCTION public.can_manage_reward_image(_folder text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT EXISTS (SELECT 1 FROM companies c WHERE c.id::text=_folder AND (is_admin() OR is_owner_of(c.id)));
$$;
REVOKE EXECUTE ON FUNCTION public.can_read_reward_image(text), public.can_manage_reward_image(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_read_reward_image(text), public.can_manage_reward_image(text) TO authenticated;

CREATE POLICY "fotos de premios leitura" ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='reward-images' AND public.can_read_reward_image((storage.foldername(name))[1]));
CREATE POLICY "fotos de premios envio" ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='reward-images' AND public.can_manage_reward_image((storage.foldername(name))[1]));
CREATE POLICY "fotos de premios remocao" ON storage.objects FOR DELETE TO authenticated
 USING (bucket_id='reward-images' AND public.can_manage_reward_image((storage.foldername(name))[1]));
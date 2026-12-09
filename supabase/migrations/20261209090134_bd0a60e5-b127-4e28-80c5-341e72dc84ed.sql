CREATE OR REPLACE FUNCTION public.metricas_clube(_company_id uuid, _period text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path TO 'public' AS $$
DECLARE s timestamptz;
BEGIN
 IF NOT (public.is_owner_of(_company_id) OR public.is_admin()) THEN RAISE EXCEPTION 'Você não tem acesso a esta loja.'; END IF;
 s := CASE _period
  WHEN 'mes' THEN date_trunc('month', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'
  WHEN '7d' THEN now() - interval '7 days'
  WHEN '30d' THEN now() - interval '30 days'
  WHEN 'total' THEN '-infinity'::timestamptz
  ELSE NULL END;
 IF s IS NULL THEN RAISE EXCEPTION 'Período inválido.'; END IF;
 RETURN jsonb_build_object(
  'customers',(SELECT count(*) FROM public.memberships WHERE company_id=_company_id),
  'newCustomers',(SELECT count(*) FROM public.memberships WHERE company_id=_company_id AND created_at>=s),
  'pointsGiven',(SELECT coalesce(sum(points),0) FROM public.transactions WHERE company_id=_company_id AND points>0 AND created_at>=s),
  'pointsRedeemed',(SELECT coalesce(-sum(points),0) FROM public.transactions WHERE company_id=_company_id AND type='resgate' AND points<0 AND created_at>=s),
  'redemptions',(SELECT count(*) FROM public.redemptions WHERE company_id=_company_id AND created_at>=s));
END $$;
REVOKE EXECUTE ON FUNCTION public.metricas_clube(uuid,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.metricas_clube(uuid,text) TO authenticated;
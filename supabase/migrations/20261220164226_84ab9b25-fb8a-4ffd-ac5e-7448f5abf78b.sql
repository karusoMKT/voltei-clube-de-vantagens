-- Dono/admin edita só os campos de localização, com a regra de acesso da própria tabela
grant update (latitude, longitude, proximity_radius_meters) on public.companies to authenticated;
alter function public.salvar_localizacao_loja(uuid, double precision, double precision, integer) security invoker;

-- As funções com privilégio saem da API pública; ficam apenas atalhos sem privilégio
alter function public.lojas_proximidade() set schema private;
alter function public.avisar_loja_proxima(uuid) set schema private;
grant usage on schema private to authenticated;
revoke execute on function private.lojas_proximidade(), private.avisar_loja_proxima(uuid) from public, anon;
grant execute on function private.lojas_proximidade(), private.avisar_loja_proxima(uuid) to authenticated;

create function public.lojas_proximidade()
returns table(id uuid, name text, latitude double precision, longitude double precision, radius_meters integer, is_member boolean)
language sql stable set search_path to ''
as $$ select * from private.lojas_proximidade(); $$;

create function public.avisar_loja_proxima(_company_id uuid)
returns jsonb
language sql set search_path to ''
as $$ select private.avisar_loja_proxima(_company_id); $$;

revoke execute on function public.lojas_proximidade(), public.avisar_loja_proxima(uuid) from public, anon;
grant execute on function public.lojas_proximidade(), public.avisar_loja_proxima(uuid) to authenticated;
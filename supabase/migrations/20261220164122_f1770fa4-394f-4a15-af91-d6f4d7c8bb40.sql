-- Localização das lojas
alter table public.companies
  add column latitude double precision,
  add column longitude double precision,
  add column proximity_radius_meters integer not null default 300,
  add constraint companies_location_pair check ((latitude is null) = (longitude is null)),
  add constraint companies_latitude_range check (latitude is null or latitude between -90 and 90),
  add constraint companies_longitude_range check (longitude is null or longitude between -180 and 180),
  add constraint companies_proximity_radius_range check (proximity_radius_meters between 50 and 2000);

-- Preferência do cliente: desligada por padrão
alter table public.notification_preferences
  add column nearby_stores boolean not null default false;

-- Dono ou admin define o ponto e o raio da loja (latitude e longitude nulas removem o ponto)
create or replace function public.salvar_localizacao_loja(_company_id uuid, _latitude double precision, _longitude double precision, _radius integer)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if auth.uid() is null or not (public.is_owner_of(_company_id) or public.is_admin()) then
    raise exception 'Só o dono da loja pode alterar a localização.';
  end if;
  if (_latitude is null) <> (_longitude is null) then
    raise exception 'Informe latitude e longitude juntas.';
  end if;
  if _latitude is not null and (_latitude not between -90 and 90 or _longitude not between -180 and 180) then
    raise exception 'Localização inválida.';
  end if;
  if _radius is null or _radius not between 50 and 2000 then
    raise exception 'O raio deve ficar entre 50 e 2000 metros.';
  end if;
  update public.companies
     set latitude = _latitude, longitude = _longitude, proximity_radius_meters = _radius
   where id = _company_id;
  if not found then raise exception 'Loja não encontrada.'; end if;
end $$;

-- Lojas ativas com ponto definido: as da cidade do cliente e as que ele já participa
create or replace function public.lojas_proximidade()
returns table(id uuid, name text, latitude double precision, longitude double precision, radius_meters integer, is_member boolean)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare _uid uuid := auth.uid(); _city text;
begin
  if _uid is null or not public.is_customer() then
    raise exception 'Entre como cliente para ver lojas por perto.';
  end if;
  select public._norm_city(p.city) into _city from public.profiles p where p.id = _uid;
  return query
    select c.id, c.name, c.latitude, c.longitude, c.proximity_radius_meters,
           exists (select 1 from public.memberships m where m.customer_id = _uid and m.company_id = c.id)
      from public.companies c
     where c.active and c.latitude is not null and c.longitude is not null
       and (coalesce(_city, '') = '' or public._norm_city(c.city) = _city
            or exists (select 1 from public.memberships m where m.customer_id = _uid and m.company_id = c.id))
     order by c.name;
end $$;

-- Registra o aviso de proximidade do próprio cliente, no máximo 1 por loja a cada 24 horas
create or replace function public.avisar_loja_proxima(_company_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _uid uuid := auth.uid();
  _name text;
  _member boolean;
  _balance integer;
  _next_name text;
  _next_cost integer;
  _can_redeem boolean := false;
  _alt boolean;
  _tail text;
  _body text;
  _title text := 'Você está pertinho!';
begin
  if _uid is null or not public.is_customer() then
    raise exception 'Entre como cliente para receber avisos de lojas por perto.';
  end if;
  if not coalesce((select p.nearby_stores from public.notification_preferences p where p.user_id = _uid), false) then
    return jsonb_build_object('notified', false, 'reason', 'off');
  end if;
  select c.name into _name from public.companies c
   where c.id = _company_id and c.active and c.latitude is not null and c.longitude is not null;
  if _name is null then
    return jsonb_build_object('notified', false, 'reason', 'unavailable');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('nearby:' || _uid::text || ':' || _company_id::text, 0));
  if exists (select 1 from public.notifications n
              where n.user_id = _uid and n.type = 'nearby_store'
                and n.dedupe_key like 'nearby:' || _company_id::text || ':%'
                and n.created_at > now() - interval '24 hours') then
    return jsonb_build_object('notified', false, 'reason', 'cooldown');
  end if;

  select m.points_balance into _balance from public.memberships m
   where m.customer_id = _uid and m.company_id = _company_id;
  _member := found;
  _alt := (extract(doy from (now() at time zone 'America/Sao_Paulo'))::int % 2) = 1;

  if _member then
    select r.name, r.cost_points into _next_name, _next_cost from public.rewards r
     where r.company_id = _company_id and r.active and r.cost_points > _balance
     order by r.cost_points limit 1;
    _can_redeem := exists (select 1 from public.rewards r
                            where r.company_id = _company_id and r.active and r.cost_points <= _balance);
    if _next_name is not null then
      _tail := case when _next_cost - _balance = 1 then 'Falta 1 ponto para ' else 'Faltam ' || (_next_cost - _balance) || ' pontos para ' end
               || _next_name || '. Que tal passar lá hoje?';
    elsif _can_redeem then
      _tail := 'Você já pode resgatar um prêmio. Que tal passar lá hoje?';
    else
      _tail := 'Que tal passar lá hoje para garantir seus pontos?';
    end if;
  else
    _tail := 'Passa lá e conhece as vantagens do clube.';
  end if;

  _body := case when _alt then 'Olha quem está logo ali: ' || _name || '! ' else 'Ei! Você está pertinho da ' || _name || '. ' end || _tail;

  -- O aviso aparece com o app aberto, então não vai para a fila de envio ao celular.
  insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key, push_sent_at)
  values (_uid, _company_id, 'nearby_store', _title, _body,
          case when _member then '/cliente' else '/cliente/vitrine' end,
          case when _member then jsonb_build_object('company_id', _company_id) else '{}'::jsonb end,
          'nearby:' || _company_id::text || ':' || floor(extract(epoch from clock_timestamp()))::bigint, now())
  on conflict (user_id, dedupe_key) do nothing;

  return jsonb_build_object('notified', true, 'title', _title, 'body', _body, 'member', _member,
                            'company_id', _company_id, 'name', _name);
end $$;

revoke execute on function public.salvar_localizacao_loja(uuid, double precision, double precision, integer),
  public.lojas_proximidade(), public.avisar_loja_proxima(uuid) from public, anon;
grant execute on function public.salvar_localizacao_loja(uuid, double precision, double precision, integer),
  public.lojas_proximidade(), public.avisar_loja_proxima(uuid) to authenticated;
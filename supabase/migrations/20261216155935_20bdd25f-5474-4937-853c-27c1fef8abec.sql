create extension if not exists pg_cron with schema pg_catalog;

-- ============ Tabelas ============
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  action_url text,
  metadata jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  read_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
grant select on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "ver minhas notificações" on public.notifications for select to authenticated using (user_id = auth.uid());
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_company_idx on public.notifications (company_id);
create index notifications_push_queue_idx on public.notifications (created_at) where push_sent_at is null;

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  new_rewards boolean not null default true,
  new_promotions boolean not null default true,
  new_stores boolean not null default true,
  member_milestones boolean not null default true,
  weekly_ranking boolean not null default true,
  weekly_rewards boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
alter table public.notification_preferences enable row level security;
create policy "ver minhas preferências" on public.notification_preferences for select to authenticated using (user_id = auth.uid());
create policy "criar minhas preferências" on public.notification_preferences for insert to authenticated with check (user_id = auth.uid());
create policy "editar minhas preferências" on public.notification_preferences for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
grant select on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
alter table public.push_subscriptions enable row level security;
create policy "ver meus aparelhos" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.notification_milestones (
  company_id uuid not null references public.companies(id) on delete cascade,
  milestone integer not null,
  reached_at timestamptz not null default now(),
  primary key (company_id, milestone)
);
grant all on public.notification_milestones to service_role;
alter table public.notification_milestones enable row level security;

-- Marcos já ultrapassados não geram aviso retroativo.
insert into public.notification_milestones (company_id, milestone)
select c.id, ms from public.companies c
cross join unnest(array[50,100,250,500,1000,2500,5000]) ms
where (select count(*) from public.memberships m where m.company_id = c.id) >= ms;

-- ============ Helpers internos ============
create or replace function public._norm_city(_v text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(translate(lower(btrim(coalesce(_v, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '\s+', ' ', 'g')
$$;

create or replace function public._notif_on(_user uuid, _cat text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case _cat
      when 'new_rewards' then p.new_rewards
      when 'new_promotions' then p.new_promotions
      when 'new_stores' then p.new_stores
      when 'member_milestones' then p.member_milestones
      when 'weekly_ranking' then p.weekly_ranking
      when 'weekly_rewards' then p.weekly_rewards
      else true end
    from public.notification_preferences p where p.user_id = _user), true)
$$;

-- ============ Gatilhos ============
create or replace function public.notify_new_reward() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.active or (tg_op = 'UPDATE' and old.active) then return new; end if;
  begin
    insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
    select m.customer_id, new.company_id, 'new_reward', 'Novo prêmio em ' || c.name,
           new.name || ' por ' || new.cost_points || ' pontos.', '/cliente/premios',
           jsonb_build_object('company_id', new.company_id, 'reward_id', new.id), 'reward:' || new.id
    from public.memberships m
    join public.companies c on c.id = m.company_id and c.active
    join public.user_roles r on r.user_id = m.customer_id and r.role = 'cliente'
    where m.company_id = new.company_id and public._notif_on(m.customer_id, 'new_rewards')
    on conflict (user_id, dedupe_key) do nothing;
  exception when others then raise warning 'notify_new_reward: %', sqlerrm;
  end;
  return new;
end $$;
create trigger rewards_notify after insert or update of active on public.rewards
for each row execute function public.notify_new_reward();

create or replace function public.notify_new_promotion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'ativa' or new.ends_at <= now() or (tg_op = 'UPDATE' and old.status = 'ativa') then return new; end if;
  begin
    insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
    select m.customer_id, new.company_id, 'new_promotion', 'Nova promoção em ' || c.name,
           new.title, '/cliente/vitrine',
           jsonb_build_object('company_id', new.company_id, 'promotion_id', new.id), 'promotion:' || new.id
    from public.memberships m
    join public.companies c on c.id = m.company_id and c.active
    join public.user_roles r on r.user_id = m.customer_id and r.role = 'cliente'
    where m.company_id = new.company_id and public._notif_on(m.customer_id, 'new_promotions')
    on conflict (user_id, dedupe_key) do nothing;
  exception when others then raise warning 'notify_new_promotion: %', sqlerrm;
  end;
  return new;
end $$;
create trigger promotions_notify after insert or update of status on public.promotions
for each row execute function public.notify_new_promotion();

create or replace function public.notify_new_store() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.active or public._norm_city(new.city) = '' or new.created_at < now() - interval '30 days' then return new; end if;
  begin
    insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
    select p.id, new.id, 'new_store', 'Nova loja em ' || btrim(new.city),
           new.name || ' entrou no Clube Voltei. Conheça e participe!', '/cliente/vitrine',
           jsonb_build_object('company_id', new.id), 'store:' || new.id
    from public.profiles p
    join public.user_roles r on r.user_id = p.id and r.role = 'cliente'
    where public._norm_city(p.city) = public._norm_city(new.city)
      and not exists (select 1 from public.memberships m where m.customer_id = p.id and m.company_id = new.id)
      and public._notif_on(p.id, 'new_stores')
    on conflict (user_id, dedupe_key) do nothing;
  exception when others then raise warning 'notify_new_store: %', sqlerrm;
  end;
  return new;
end $$;
create trigger companies_notify after insert or update of active, city on public.companies
for each row execute function public.notify_new_store();

create or replace function public.notify_member_milestone() returns trigger
language plpgsql security definer set search_path = public as $$
declare _n integer; _ms integer; _hit integer; _rows integer;
begin
  begin
    select count(*) into _n from public.memberships where company_id = new.company_id;
    foreach _ms in array array[50,100,250,500,1000,2500,5000] loop
      if _n >= _ms then
        insert into public.notification_milestones (company_id, milestone) values (new.company_id, _ms)
        on conflict do nothing;
        get diagnostics _rows = row_count;
        if _rows > 0 then _hit := _ms; end if;
      end if;
    end loop;
    if _hit is not null then
      insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
      select r.user_id, new.company_id, 'member_milestone', _hit || ' clientes no clube!',
             'Sua loja chegou a ' || _hit || ' clientes no Clube Voltei. Parabéns!', '/empresa/resumo',
             jsonb_build_object('company_id', new.company_id, 'milestone', _hit),
             'milestone:' || new.company_id || ':' || _hit
      from public.user_roles r
      where r.company_id = new.company_id and r.role = 'dono' and public._notif_on(r.user_id, 'member_milestones')
      on conflict (user_id, dedupe_key) do nothing;
    end if;
  exception when others then raise warning 'notify_member_milestone: %', sqlerrm;
  end;
  return new;
end $$;
create trigger memberships_notify after insert on public.memberships
for each row execute function public.notify_member_milestone();

-- ============ Resumos semanais (executados pelo agendador) ============
create or replace function public.gerar_resumos_semanais() returns void
language plpgsql security definer set search_path = public as $$
declare
  _local_start timestamp := date_trunc('week', now() at time zone 'America/Sao_Paulo') - interval '7 days';
  _start timestamptz := _local_start at time zone 'America/Sao_Paulo';
  _end timestamptz := (_local_start + interval '7 days') at time zone 'America/Sao_Paulo';
  _week text := to_char(_local_start, 'YYYY-MM-DD');
begin
  insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
  select r.user_id, t.company_id, 'weekly_ranking',
         'Líder da semana: ' || coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Cliente'),
         coalesce(nullif(btrim(p.full_name), ''), 'Um cliente') || ' foi quem mais comprou na semana (R$ '
           || replace(to_char(t.total, 'FM999999990.00'), '.', ',') || '). Que tal premiar?',
         '/empresa/resumo',
         jsonb_build_object('company_id', t.company_id, 'customer_id', t.customer_id, 'week', _week, 'total', t.total),
         'weekly_ranking:' || t.company_id || ':' || _week
  from (
    select distinct on (x.company_id) x.company_id, x.customer_id, x.total from (
      select company_id, customer_id, sum(coalesce(amount_reais, 0)) total
      from public.transactions
      where type = 'compra' and created_at >= _start and created_at < _end
      group by company_id, customer_id) x
    where x.total > 0
    order by x.company_id, x.total desc, x.customer_id) t
  join public.companies c on c.id = t.company_id and c.active and c.plan = 'premium'
  join public.profiles p on p.id = t.customer_id
  join public.user_roles r on r.company_id = t.company_id and r.role = 'dono'
  where public._notif_on(r.user_id, 'weekly_ranking')
  on conflict (user_id, dedupe_key) do nothing;

  insert into public.notifications (user_id, company_id, type, title, body, action_url, metadata, dedupe_key)
  select r.user_id, s.company_id, 'weekly_rewards', 'Prêmios da semana',
         case when s.qty = 1 then '1 prêmio resgatado' else s.qty || ' prêmios resgatados' end
           || ' na semana, somando ' || s.points || ' pontos.',
         '/empresa/resumo',
         jsonb_build_object('company_id', s.company_id, 'week', _week, 'redemptions', s.qty, 'points', s.points),
         'weekly_rewards:' || s.company_id || ':' || _week
  from (
    select d.company_id, count(*) qty, coalesce(sum(w.cost_points), 0) points
    from public.redemptions d join public.rewards w on w.id = d.reward_id
    where d.status <> 'cancelado' and d.created_at >= _start and d.created_at < _end
    group by d.company_id) s
  join public.companies c on c.id = s.company_id and c.active
  join public.user_roles r on r.company_id = s.company_id and r.role = 'dono'
  where public._notif_on(r.user_id, 'weekly_rewards')
  on conflict (user_id, dedupe_key) do nothing;
end $$;

-- ============ RPCs do app ============
create or replace function public.marcar_notificacoes_lidas(_id uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare _n integer;
begin
  if auth.uid() is null then raise exception 'Entre para continuar.'; end if;
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (_id is null or id = _id);
  get diagnostics _n = row_count;
  return _n;
end $$;

create or replace function public.salvar_push_subscription(_endpoint text, _p256dh text, _auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre para continuar.'; end if;
  if _endpoint is null or _endpoint !~ '^https://' or length(_endpoint) > 2000
     or coalesce(length(_p256dh), 0) not between 20 and 300 or coalesce(length(_auth), 0) not between 8 and 100 then
    raise exception 'Não conseguimos ativar as notificações neste aparelho.';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), _endpoint, _p256dh, _auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.remover_push_subscription(_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre para continuar.'; end if;
  delete from public.push_subscriptions where endpoint = _endpoint and user_id = auth.uid();
end $$;

-- Fila de envio para o celular: só o servidor reserva avisos.
create or replace function public.claim_push_queue(_limit integer default 100)
returns table (id uuid, user_id uuid, title text, body text, action_url text)
language sql security definer set search_path = public as $$
  update public.notifications n set push_sent_at = now()
  where n.id in (
    select q.id from public.notifications q
    where q.push_sent_at is null and q.created_at > now() - interval '24 hours'
    order by q.created_at limit greatest(1, least(coalesce(_limit, 100), 500))
    for update skip locked)
  returning n.id, n.user_id, n.title, n.body, n.action_url
$$;

revoke execute on function public._norm_city(text), public._notif_on(uuid, text), public.notify_new_reward(),
  public.notify_new_promotion(), public.notify_new_store(), public.notify_member_milestone(),
  public.gerar_resumos_semanais(), public.claim_push_queue(integer) from public, anon, authenticated;
grant execute on function public.claim_push_queue(integer) to service_role;
revoke execute on function public.marcar_notificacoes_lidas(uuid), public.salvar_push_subscription(text, text, text),
  public.remover_push_subscription(text) from public, anon;
grant execute on function public.marcar_notificacoes_lidas(uuid), public.salvar_push_subscription(text, text, text),
  public.remover_push_subscription(text) to authenticated;

alter publication supabase_realtime add table public.notifications;
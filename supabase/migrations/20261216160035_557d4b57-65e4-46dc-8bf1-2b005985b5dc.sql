grant update (read_at) on public.notifications to authenticated;
grant delete on public.push_subscriptions to authenticated;

drop policy "ver minhas notificações" on public.notifications;
create policy "ver minhas notificações" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "marcar minhas notificações" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy "ver minhas preferências" on public.notification_preferences;
drop policy "criar minhas preferências" on public.notification_preferences;
drop policy "editar minhas preferências" on public.notification_preferences;
create policy "ver minhas preferências" on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "criar minhas preferências" on public.notification_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy "editar minhas preferências" on public.notification_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy "ver meus aparelhos" on public.push_subscriptions;
create policy "ver meus aparelhos" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "remover meus aparelhos" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.marcar_notificacoes_lidas(_id uuid default null) returns integer
language plpgsql security invoker set search_path = public as $$
declare _n integer;
begin
  if auth.uid() is null then raise exception 'Entre para continuar.'; end if;
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (_id is null or id = _id);
  get diagnostics _n = row_count;
  return _n;
end $$;

create or replace function public.remover_push_subscription(_endpoint text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre para continuar.'; end if;
  delete from public.push_subscriptions where endpoint = _endpoint and user_id = auth.uid();
end $$;
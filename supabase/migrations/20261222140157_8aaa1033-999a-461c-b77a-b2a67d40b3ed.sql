create or replace function private.avisar_loja_proxima(_company_id uuid)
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
  _next_cost integer;
  _missing integer;
  _messages text[];
  _template text;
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

  if _member then
    select r.cost_points into _next_cost from public.rewards r
     where r.company_id = _company_id and r.active and r.cost_points > _balance
     order by r.cost_points limit 1;
    _missing := case when _next_cost is not null then _next_cost - _balance else null end;
    if _missing is not null and _missing > 0 then
      _messages := array[
        'Ei, tá passando pertinho da {loja}! Vai passar direto mesmo ou vai garantir seus pontos? 😉',
        'Olha quem tá logo ali: {loja}! Faltam só {pontos} pts pro seu próximo prêmio. Passa lá!',
        'Deu a hora de uma paradinha na {loja}! Você tá bem perto — aproveita pra pontuar hoje.',
        'Seu prêmio na {loja} tá quase no bolso (faltam {pontos} pts). E você já tá do lado!',
        'Passando perto da {loja}? Dá um pulo lá, mostra seu QR e soma mais pontos no seu clube!'
      ];
    else
      _messages := array[
        'Ei, tá passando pertinho da {loja}! Vai passar direto mesmo ou vai garantir seus pontos? 😉',
        'Deu a hora de uma paradinha na {loja}! Você tá bem perto — aproveita pra pontuar hoje.',
        'Passando perto da {loja}? Dá um pulo lá, mostra seu QR e soma mais pontos no seu clube!'
      ];
    end if;
  else
    _messages := array[
      'Olha só quem tá aqui pertinho: {loja}! Passa lá pra conhecer e já começar a juntar pontos.',
      'Você tá do lado de uma loja parceira do Voltei! Que tal conhecer a {loja} hoje?',
      'Passando pela região? A {loja} faz parte do clube — entra lá pra conhecer e já pontuar!',
      'Se bater a curiosidade, a {loja} tá logo ali do lado e tem vantagens pro pessoal do Voltei.',
      'Dica rápida de quem tá perto: a {loja} tá te esperando! Passa lá e entra pro clube deles.'
    ];
  end if;

  _template := _messages[1 + floor(random() * array_length(_messages, 1))::integer];
  _body := replace(replace(_template, '{loja}', _name), '{pontos}', coalesce(_missing::text, '0'));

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
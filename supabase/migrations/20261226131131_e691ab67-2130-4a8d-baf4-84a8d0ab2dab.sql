-- Funções privilegiadas saem da API pública; na API fica só uma ponte sem privilégios.
-- As verificações de papel e de loja continuam dentro de cada função, sem alteração.
grant usage on schema private to service_role;

alter function public.aceitar_indicacao(_code text) set schema private;
create function public.aceitar_indicacao(_code text)
returns uuid
language sql volatile security invoker set search_path to ''
as $w$ select private.aceitar_indicacao($1); $w$;
revoke all on function public.aceitar_indicacao(_code text) from public, anon;
grant execute on function public.aceitar_indicacao(_code text) to authenticated, service_role;

alter function public.admin_criar_empresa(_name text, _slug text, _plan text, _monthly_fee numeric) set schema private;
create function public.admin_criar_empresa(_name text, _slug text, _plan text, _monthly_fee numeric)
returns uuid
language sql volatile security invoker set search_path to ''
as $w$ select private.admin_criar_empresa($1, $2, $3, $4); $w$;
revoke all on function public.admin_criar_empresa(_name text, _slug text, _plan text, _monthly_fee numeric) from public, anon;
grant execute on function public.admin_criar_empresa(_name text, _slug text, _plan text, _monthly_fee numeric) to authenticated, service_role;

alter function public.admin_definir_estado(_id uuid, _state text) set schema private;
create function public.admin_definir_estado(_id uuid, _state text)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.admin_definir_estado($1, $2); $w$;
revoke all on function public.admin_definir_estado(_id uuid, _state text) from public, anon;
grant execute on function public.admin_definir_estado(_id uuid, _state text) to authenticated, service_role;

alter function public.admin_editar_empresa(_id uuid, _name text, _slug text, _plan text, _monthly_fee numeric, _city text, _logo_url text, _active boolean, _address text) set schema private;
create function public.admin_editar_empresa(_id uuid, _name text, _slug text, _plan text, _monthly_fee numeric, _city text, _logo_url text, _active boolean, _address text DEFAULT ''::text)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.admin_editar_empresa($1, $2, $3, $4, $5, $6, $7, $8, $9); $w$;
revoke all on function public.admin_editar_empresa(_id uuid, _name text, _slug text, _plan text, _monthly_fee numeric, _city text, _logo_url text, _active boolean, _address text) from public, anon;
grant execute on function public.admin_editar_empresa(_id uuid, _name text, _slug text, _plan text, _monthly_fee numeric, _city text, _logo_url text, _active boolean, _address text) to authenticated, service_role;

alter function public.admin_excluir_empresa(_id uuid) set schema private;
create function public.admin_excluir_empresa(_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.admin_excluir_empresa($1); $w$;
revoke all on function public.admin_excluir_empresa(_id uuid) from public, anon;
grant execute on function public.admin_excluir_empresa(_id uuid) to authenticated, service_role;

alter function public.aprovar_foto(_submission_id uuid) set schema private;
create function public.aprovar_foto(_submission_id uuid)
returns integer
language sql volatile security invoker set search_path to ''
as $w$ select private.aprovar_foto($1); $w$;
revoke all on function public.aprovar_foto(_submission_id uuid) from public, anon;
grant execute on function public.aprovar_foto(_submission_id uuid) to authenticated, service_role;

alter function public.ativar_premio(_reward_id uuid, _active boolean) set schema private;
create function public.ativar_premio(_reward_id uuid, _active boolean)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.ativar_premio($1, $2); $w$;
revoke all on function public.ativar_premio(_reward_id uuid, _active boolean) from public, anon;
grant execute on function public.ativar_premio(_reward_id uuid, _active boolean) to authenticated, service_role;

alter function public.buscar_cliente_por_telefone(_company_id uuid, _telefone text) set schema private;
create function public.buscar_cliente_por_telefone(_company_id uuid, _telefone text)
returns TABLE(id uuid, full_name text, instagram text, points_balance integer)
language sql stable security invoker set search_path to ''
as $w$ select * from private.buscar_cliente_por_telefone($1, $2); $w$;
revoke all on function public.buscar_cliente_por_telefone(_company_id uuid, _telefone text) from public, anon;
grant execute on function public.buscar_cliente_por_telefone(_company_id uuid, _telefone text) to authenticated, service_role;

alter function public.can_manage_reward_image(_folder text) set schema private;
create function public.can_manage_reward_image(_folder text)
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.can_manage_reward_image($1); $w$;
revoke all on function public.can_manage_reward_image(_folder text) from public, anon;
grant execute on function public.can_manage_reward_image(_folder text) to authenticated, service_role;

alter function public.can_read_company_logo(_folder text) set schema private;
create function public.can_read_company_logo(_folder text)
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.can_read_company_logo($1); $w$;
revoke all on function public.can_read_company_logo(_folder text) from public, anon;
grant execute on function public.can_read_company_logo(_folder text) to authenticated, service_role;

alter function public.can_read_reward_image(_folder text) set schema private;
create function public.can_read_reward_image(_folder text)
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.can_read_reward_image($1); $w$;
revoke all on function public.can_read_reward_image(_folder text) from public, anon;
grant execute on function public.can_read_reward_image(_folder text) to authenticated, service_role;

alter function public.criar_premio(_company_id uuid, _name text, _cost_reais numeric, _cost_points integer) set schema private;
create function public.criar_premio(_company_id uuid, _name text, _cost_reais numeric, _cost_points integer)
returns uuid
language sql volatile security invoker set search_path to ''
as $w$ select private.criar_premio($1, $2, $3, $4); $w$;
revoke all on function public.criar_premio(_company_id uuid, _name text, _cost_reais numeric, _cost_points integer) from public, anon;
grant execute on function public.criar_premio(_company_id uuid, _name text, _cost_reais numeric, _cost_points integer) to authenticated, service_role;

alter function public.definir_imagem_premio(_reward_id uuid, _url text) set schema private;
create function public.definir_imagem_premio(_reward_id uuid, _url text)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.definir_imagem_premio($1, $2); $w$;
revoke all on function public.definir_imagem_premio(_reward_id uuid, _url text) from public, anon;
grant execute on function public.definir_imagem_premio(_reward_id uuid, _url text) to authenticated, service_role;

alter function public.editar_premio(_reward_id uuid, _name text, _cost_reais numeric, _cost_points integer) set schema private;
create function public.editar_premio(_reward_id uuid, _name text, _cost_reais numeric, _cost_points integer)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.editar_premio($1, $2, $3, $4); $w$;
revoke all on function public.editar_premio(_reward_id uuid, _name text, _cost_reais numeric, _cost_points integer) from public, anon;
grant execute on function public.editar_premio(_reward_id uuid, _name text, _cost_reais numeric, _cost_points integer) to authenticated, service_role;

alter function public.encerrar_promocao(_id uuid) set schema private;
create function public.encerrar_promocao(_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.encerrar_promocao($1); $w$;
revoke all on function public.encerrar_promocao(_id uuid) from public, anon;
grant execute on function public.encerrar_promocao(_id uuid) to authenticated, service_role;

alter function public.entregar_resgate(_redemption_id uuid) set schema private;
create function public.entregar_resgate(_redemption_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.entregar_resgate($1); $w$;
revoke all on function public.entregar_resgate(_redemption_id uuid) from public, anon;
grant execute on function public.entregar_resgate(_redemption_id uuid) to authenticated, service_role;

alter function public.enviar_foto(_company_id uuid, _image_path text) set schema private;
create function public.enviar_foto(_company_id uuid, _image_path text)
returns uuid
language sql volatile security invoker set search_path to ''
as $w$ select private.enviar_foto($1, $2); $w$;
revoke all on function public.enviar_foto(_company_id uuid, _image_path text) from public, anon;
grant execute on function public.enviar_foto(_company_id uuid, _image_path text) to authenticated, service_role;

alter function public.is_admin() set schema private;
create function public.is_admin()
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.is_admin(); $w$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

alter function public.is_owner_of(_company uuid) set schema private;
create function public.is_owner_of(_company uuid)
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.is_owner_of($1); $w$;
revoke all on function public.is_owner_of(_company uuid) from public, anon;
grant execute on function public.is_owner_of(_company uuid) to authenticated, service_role;

alter function public.is_staff_of(_company uuid) set schema private;
create function public.is_staff_of(_company uuid)
returns boolean
language sql stable security invoker set search_path to ''
as $w$ select private.is_staff_of($1); $w$;
revoke all on function public.is_staff_of(_company uuid) from public, anon;
grant execute on function public.is_staff_of(_company uuid) to authenticated, service_role;

alter function public.lancar_compra(_company_id uuid, _customer_id uuid, _valor_em_reais numeric) set schema private;
create function public.lancar_compra(_company_id uuid, _customer_id uuid, _valor_em_reais numeric)
returns integer
language sql volatile security invoker set search_path to ''
as $w$ select private.lancar_compra($1, $2, $3); $w$;
revoke all on function public.lancar_compra(_company_id uuid, _customer_id uuid, _valor_em_reais numeric) from public, anon;
grant execute on function public.lancar_compra(_company_id uuid, _customer_id uuid, _valor_em_reais numeric) to authenticated, service_role;

alter function public.lancar_pontos(_company uuid, _customer uuid, _type public.transaction_type, _points integer) set schema private;
create function public.lancar_pontos(_company uuid, _customer uuid, _type public.transaction_type, _points integer)
returns integer
language sql volatile security invoker set search_path to ''
as $w$ select private.lancar_pontos($1, $2, $3, $4); $w$;
revoke all on function public.lancar_pontos(_company uuid, _customer uuid, _type public.transaction_type, _points integer) from public, anon;
grant execute on function public.lancar_pontos(_company uuid, _customer uuid, _type public.transaction_type, _points integer) to authenticated, service_role;

alter function public.lojas_parceiras() set schema private;
create function public.lojas_parceiras()
returns TABLE(id uuid, name text, slug text, logo_url text, city text, state text, address text, rewards jsonb)
language sql stable security invoker set search_path to ''
as $w$ select * from private.lojas_parceiras(); $w$;
revoke all on function public.lojas_parceiras() from public, anon;
grant execute on function public.lojas_parceiras() to authenticated, service_role;

alter function public.meu_codigo_indicacao(_company_id uuid) set schema private;
create function public.meu_codigo_indicacao(_company_id uuid DEFAULT NULL::uuid)
returns text
language sql volatile security invoker set search_path to ''
as $w$ select private.meu_codigo_indicacao($1); $w$;
revoke all on function public.meu_codigo_indicacao(_company_id uuid) from public, anon;
grant execute on function public.meu_codigo_indicacao(_company_id uuid) to authenticated, service_role;

alter function public.participar_clube(_company_id uuid) set schema private;
create function public.participar_clube(_company_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.participar_clube($1); $w$;
revoke all on function public.participar_clube(_company_id uuid) from public, anon;
grant execute on function public.participar_clube(_company_id uuid) to authenticated, service_role;

alter function public.premiar_cliente(_company_id uuid, _customer_id uuid, _points integer, _reward_id uuid) set schema private;
create function public.premiar_cliente(_company_id uuid, _customer_id uuid, _points integer, _reward_id uuid)
returns jsonb
language sql volatile security invoker set search_path to ''
as $w$ select private.premiar_cliente($1, $2, $3, $4); $w$;
revoke all on function public.premiar_cliente(_company_id uuid, _customer_id uuid, _points integer, _reward_id uuid) from public, anon;
grant execute on function public.premiar_cliente(_company_id uuid, _customer_id uuid, _points integer, _reward_id uuid) to authenticated, service_role;

alter function public.promocoes_vitrine() set schema private;
create function public.promocoes_vitrine()
returns TABLE(id uuid, company_id uuid, company_name text, title text, kind text, discount_type text, discount_value numeric, gift text, buy_qty integer, pay_qty integer, description text, ends_at timestamp with time zone)
language sql stable security invoker set search_path to ''
as $w$ select * from private.promocoes_vitrine(); $w$;
revoke all on function public.promocoes_vitrine() from public, anon;
grant execute on function public.promocoes_vitrine() to authenticated, service_role;

alter function public.publicar_promocao(_id uuid) set schema private;
create function public.publicar_promocao(_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.publicar_promocao($1); $w$;
revoke all on function public.publicar_promocao(_id uuid) from public, anon;
grant execute on function public.publicar_promocao(_id uuid) to authenticated, service_role;

alter function public.quero_promocao(_promotion_id uuid) set schema private;
create function public.quero_promocao(_promotion_id uuid)
returns jsonb
language sql volatile security invoker set search_path to ''
as $w$ select private.quero_promocao($1); $w$;
revoke all on function public.quero_promocao(_promotion_id uuid) from public, anon;
grant execute on function public.quero_promocao(_promotion_id uuid) to authenticated, service_role;

alter function public.recusar_foto(_submission_id uuid) set schema private;
create function public.recusar_foto(_submission_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.recusar_foto($1); $w$;
revoke all on function public.recusar_foto(_submission_id uuid) from public, anon;
grant execute on function public.recusar_foto(_submission_id uuid) to authenticated, service_role;

alter function public.registrar_reativacao(_company_id uuid, _customer_id uuid) set schema private;
create function public.registrar_reativacao(_company_id uuid, _customer_id uuid)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.registrar_reativacao($1, $2); $w$;
revoke all on function public.registrar_reativacao(_company_id uuid, _customer_id uuid) from public, anon;
grant execute on function public.registrar_reativacao(_company_id uuid, _customer_id uuid) to authenticated, service_role;

alter function public.resgatar_premio(_reward_id uuid) set schema private;
create function public.resgatar_premio(_reward_id uuid)
returns text
language sql volatile security invoker set search_path to ''
as $w$ select private.resgatar_premio($1); $w$;
revoke all on function public.resgatar_premio(_reward_id uuid) from public, anon;
grant execute on function public.resgatar_premio(_reward_id uuid) to authenticated, service_role;

alter function public.responder_pesquisa(_company_id uuid, _rating integer) set schema private;
create function public.responder_pesquisa(_company_id uuid, _rating integer)
returns integer
language sql volatile security invoker set search_path to ''
as $w$ select private.responder_pesquisa($1, $2); $w$;
revoke all on function public.responder_pesquisa(_company_id uuid, _rating integer) from public, anon;
grant execute on function public.responder_pesquisa(_company_id uuid, _rating integer) to authenticated, service_role;

alter function public.resumo_premium(_company_id uuid, _inactive_days integer) set schema private;
create function public.resumo_premium(_company_id uuid, _inactive_days integer DEFAULT 30)
returns jsonb
language sql stable security invoker set search_path to ''
as $w$ select private.resumo_premium($1, $2); $w$;
revoke all on function public.resumo_premium(_company_id uuid, _inactive_days integer) from public, anon;
grant execute on function public.resumo_premium(_company_id uuid, _inactive_days integer) to authenticated, service_role;

alter function public.salvar_configuracao_pesquisa(_company_id uuid, _url text, _points integer) set schema private;
create function public.salvar_configuracao_pesquisa(_company_id uuid, _url text, _points integer)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.salvar_configuracao_pesquisa($1, $2, $3); $w$;
revoke all on function public.salvar_configuracao_pesquisa(_company_id uuid, _url text, _points integer) from public, anon;
grant execute on function public.salvar_configuracao_pesquisa(_company_id uuid, _url text, _points integer) to authenticated, service_role;

alter function public.salvar_promocao(_company_id uuid, _title text, _kind text, _discount_type text, _discount_value numeric, _gift text, _buy_qty integer, _pay_qty integer, _description text, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _max_uses integer, _per_customer_limit integer, _publish boolean) set schema private;
create function public.salvar_promocao(_company_id uuid, _title text, _kind text, _discount_type text, _discount_value numeric, _gift text, _buy_qty integer, _pay_qty integer, _description text, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _max_uses integer, _per_customer_limit integer, _publish boolean)
returns uuid
language sql volatile security invoker set search_path to ''
as $w$ select private.salvar_promocao($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14); $w$;
revoke all on function public.salvar_promocao(_company_id uuid, _title text, _kind text, _discount_type text, _discount_value numeric, _gift text, _buy_qty integer, _pay_qty integer, _description text, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _max_uses integer, _per_customer_limit integer, _publish boolean) from public, anon;
grant execute on function public.salvar_promocao(_company_id uuid, _title text, _kind text, _discount_type text, _discount_value numeric, _gift text, _buy_qty integer, _pay_qty integer, _description text, _starts_at timestamp with time zone, _ends_at timestamp with time zone, _max_uses integer, _per_customer_limit integer, _publish boolean) to authenticated, service_role;

alter function public.salvar_push_subscription(_endpoint text, _p256dh text, _auth text) set schema private;
create function public.salvar_push_subscription(_endpoint text, _p256dh text, _auth text)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.salvar_push_subscription($1, $2, $3); $w$;
revoke all on function public.salvar_push_subscription(_endpoint text, _p256dh text, _auth text) from public, anon;
grant execute on function public.salvar_push_subscription(_endpoint text, _p256dh text, _auth text) to authenticated, service_role;

alter function public.salvar_regra_pontos(_company_id uuid, _points_per_real numeric) set schema private;
create function public.salvar_regra_pontos(_company_id uuid, _points_per_real numeric)
returns void
language sql volatile security invoker set search_path to ''
as $w$ select private.salvar_regra_pontos($1, $2); $w$;
revoke all on function public.salvar_regra_pontos(_company_id uuid, _points_per_real numeric) from public, anon;
grant execute on function public.salvar_regra_pontos(_company_id uuid, _points_per_real numeric) to authenticated, service_role;

alter function public.usar_codigo_promocao(_company_id uuid, _customer_id uuid, _code text) set schema private;
create function public.usar_codigo_promocao(_company_id uuid, _customer_id uuid, _code text)
returns jsonb
language sql volatile security invoker set search_path to ''
as $w$ select private.usar_codigo_promocao($1, $2, $3); $w$;
revoke all on function public.usar_codigo_promocao(_company_id uuid, _customer_id uuid, _code text) from public, anon;
grant execute on function public.usar_codigo_promocao(_company_id uuid, _customer_id uuid, _code text) to authenticated, service_role;

-- Tabela interna de marcos: registra explicitamente que ninguém a acessa pelo app.
create policy "sem acesso direto aos marcos" on public.notification_milestones
  for all to authenticated using (false) with check (false);
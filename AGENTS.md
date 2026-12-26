<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep roles in protected `public.user_roles` and owner-unit assignments in protected `public.company_owners`; owner/staff RPCs and RLS validate the selected company, never editable profiles or stored preferences.
- OwnerBusinessProvider shares a validated active unit across owner panels and checkout; unit changes invalidate company-keyed queries and remount forms to prevent stale cross-unit actions.
- Plan catalog and new-write validation expose only supported plans; migrate retired company plans to the full tier and keep legacy read aliases, because existing access and stale admin reads must remain compatible.
- Keep repeatable access-control tests alongside existing tests; opt-in live checks use environment-injected test tokens and never store credentials in source.
- Photo files go through authenticated server validation before privileged storage upload; database RPCs enforce review limits atomically, and reads use user-scoped private storage access.
- Photo approval days use America/Sao_Paulo so daily limits follow the Brazilian store calendar.
- Company reward and rate mutations use staff-authorized RPCs; monthly summaries aggregate in Postgres with RLS to avoid row-limit truncation.
- Monthly summaries use America/Sao_Paulo; member count is all current members, positive point transactions and redemption creations count in the month, and never-purchasers become inactive after their membership is older than the inactivity window.
- Role areas: admin→/admin, dono→/empresa (owner-only management), funcionario and dono→/caixa (checkout + reward delivery only); reward/rate/summary RPCs check is_owner_of or is_admin, so cashiers stay out even via API.
- Satisfaction rewards use a dedicated atomic RPC and unique customer/company response; all scores earn the same configured points, and Google invitations are independent of scores to avoid review gating.
- Action settings use a public invoker RPC delegating to a non-exposed owner/admin-validated function; credits read company values inside atomic action RPCs, including zero-value referral history, so no caller can choose a payout.
- CustomerWallet owns the selected membership across customer routes; all reward, history, photo and redemption reads are scoped to that company, with no cross-store balances.
- Store discovery projects identity fields through a customer-authorized RPC; joining is idempotent and initializes only new memberships at zero points.
- Company logos use admin-authorized, byte-validated uploads and signed read URLs so workspace public-bucket restrictions do not break authenticated displays.
- All roles share one PIN form; validate current/new/confirmation and reauthenticate the verified account with Supabase before updating its password.
- Referrals: canonical codes belong to profiles through a unique customer code table; legacy codes are read-only aliases. Referral links and query keys are customer-scoped, not store-scoped, so switching stores never changes identity.
- Referral payouts are atomic inside lancar_compra, globally unique per invitee and serialized on the invitee profile; a persistent first-purchase marker survives store deletion. Credit the purchasing store's configured bonus to the referrer's membership there, creating it at zero if absent, to preserve isolated store balances.
- Store discovery filters by the customer's profile city client-side (accent-insensitive); company state is set by an admin-only RPC.
- Reward photos live in the private reward-images bucket (workspace blocks public buckets): store the public-format URL in rewards.image_url via owner/admin RPC definir_imagem_premio, display with signed URLs and a gift placeholder.
- Promotions: writes only via owner/admin RPCs (salvar/publicar/encerrar_promocao); codes via quero_promocao and staff-only usar_codigo_promocao, which lock rows to enforce expiry, single use and limits; lancar_compra doubles points when a pontos_dobro promo is active — so clients never choose payouts.
- Premium summary: recovered sales/ranking/inactive computed only in resumo_premium (owner/admin); reactivation_actions written by registrar_reativacao and quero_promocao; premiar_cliente awards points or rewards — mirrored in src/lib/premium-summary.ts for tests.
- Customer self-deletion anonymizes the profile and disables the auth login (server fn deleteMyProfile, cliente only) instead of deleting rows, so purchase/redemption/referral history keeps its references.

- Session info is cached in memory in src/lib/session.ts and kept on transient network errors; cleared only on sign-out or a definitive auth rejection, so reopening offline does not log users out.
- QueryClient defaults to 60s staleTime and 10min gcTime; realtime channels invalidate on real changes, so revisited tabs render from cache.
- Owner and cashier photo queues share PhotoReviews and reviewPhoto; remove decided rows from the company-scoped cache before refetching so both surfaces stay consistent without duplicating payout logic.
- Notifications are created only by database triggers, the weekly SQL cron (gerar_resumos_semanais) and the customer-only avisar_loja_proxima RPC (server-built text, 24h per-store cooldown, never queued for push); each row has a per-user dedupe_key and categories are gated by notification_preferences at creation, so no client or server code inserts notices.
- Web push: VAPID keys derive from the PUSH_VAPID_SEED secret (src/lib/vapid.ts); dispatchPendingPush claims rows atomically via the service-role-only claim_push_queue and runs after reward/promotion/company actions and on app open, because scheduled HTTP callbacks are unavailable on this backend. public/push-sw.js handles push only and must never cache.
- Proximity: distance is computed on the device (src/lib/proximity.ts) and the customer's position is never sent or stored; privileged proximity functions live in the private schema behind invoker wrappers, and store coordinates are written only via salvar_localizacao_loja.
- Unit billing type changes only via admin RPC or owner linking; admin grouping and totals live in src/lib/admin-accounts.ts.

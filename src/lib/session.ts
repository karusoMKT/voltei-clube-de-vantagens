import { supabase } from "@/integrations/supabase/client";

export type SessionInfo = { userId: string; role: string; companyId: string | null } | null;

/**
 * Estado de sessão central do app. Guarda o último resultado válido em memória
 * para que trocas de tela não repitam consultas e para que falhas de rede
 * passageiras (ex.: abrir o app sem sinal) não mandem o usuário para o login.
 * A sessão só é descartada quando não há sessão guardada, quando o Supabase
 * recusa o token de verdade ou quando o usuário sai.
 */
let cached: { info: NonNullable<SessionInfo>; at: number } | null = null;
const FRESH_MS = 5 * 60 * 1000;
let listening = false;

export function clearSessionCache() { cached = null; }

function listen() {
  if (listening) return;
  const auth = supabase.auth as { onAuthStateChange?: typeof supabase.auth.onAuthStateChange };
  if (typeof auth.onAuthStateChange !== "function") return;
  listening = true;
  auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) cached = null;
    else if (cached && cached.info.userId !== session.user.id) cached = null;
  });
}

function isNetworkError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { name?: string; status?: number; message?: string };
  return err.name === "AuthRetryableFetchError" || err.status === 0 || /fetch|network|offline|timeout/i.test(err.message ?? "");
}

export async function getSessionInfo(): Promise<SessionInfo> {
  listen();
  try {
    const { data: local } = await supabase.auth.getSession();
    const session = local.session;
    if (!session) { cached = null; return null; }
    const sessionUserId = (session as { user?: { id?: string } }).user?.id;
    if (cached && (!sessionUserId || cached.info.userId === sessionUserId) && Date.now() - cached.at < FRESH_MS) return cached.info;

    const { data, error } = await supabase.auth.getUser();
    let userId = data.user?.id;
    if (error || !userId) {
      if (error && isNetworkError(error) && sessionUserId) userId = sessionUserId;
      else { cached = null; return null; }
    }
    if (cached && cached.info.userId !== userId) cached = null;

    const { data: p, error: roleError } = await supabase
      .from("user_roles").select("role, company_id").eq("user_id", userId).maybeSingle();
    if (roleError || !p) {
      if (roleError && isNetworkError(roleError) && cached) return cached.info;
      return null;
    }
    const info = { userId, role: p.role, companyId: p.company_id };
    cached = { info, at: Date.now() };
    return info;
  } catch (e) {
    return isNetworkError(e) && cached ? cached.info : null;
  }
}

export const isStaff = (role: string) => role === "funcionario" || role === "dono";

/** Área inicial de cada papel depois da entrada. */
export const isOwner = (role: string) => role === "dono";

/** Área inicial de cada papel: admin → /admin, dono → /empresa, funcionário → /caixa, cliente → /cliente. */
export const homeFor = (role: string) =>
  role === "admin" ? "/admin" : role === "dono" ? "/empresa" : role === "funcionario" ? "/caixa" : "/cliente";

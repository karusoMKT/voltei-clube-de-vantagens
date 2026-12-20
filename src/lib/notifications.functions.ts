import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dispatchPendingPush, vapidKeys } from "./push.server";

/** Chave pública usada pelo navegador para ativar as notificações no celular. */
export const getPushPublicKey = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const keys = await vapidKeys();
    if (!keys) console.error("push indisponível: o segredo PUSH_VAPID_SEED não está definido neste servidor");
    return { key: keys?.publicKey ?? null };
  });

/** Entrega no celular os avisos pendentes (cada aviso sai uma única vez). */
export const dispatchPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ sent: await dispatchPendingPush() }));

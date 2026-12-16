import { buildPushPayload } from "@block65/webcrypto-web-push";
import { isPushEndpoint } from "./notifications";
import { deriveVapidKeys, type VapidPair } from "./vapid";

const SUBJECT = "mailto:contato@voltei.app";
let pair: Promise<VapidPair> | null = null;

export function vapidKeys(): Promise<VapidPair> | null {
  const seed = process.env["PUSH_VAPID_SEED"];
  if (!seed) return null;
  pair ??= deriveVapidKeys(seed);
  return pair;
}

/**
 * Envia para o celular os avisos ainda não enviados. Cada aviso é reservado no
 * banco antes do envio, então chamadas simultâneas nunca duplicam a notificação.
 */
export async function dispatchPendingPush(): Promise<number> {
  try {
    const keys = await vapidKeys();
    if (!keys) return 0;
    const vapid = { subject: SUBJECT, ...keys };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let sent = 0;
    for (let round = 0; round < 5; round++) {
      const { data: rows, error } = await supabaseAdmin.rpc("claim_push_queue", { _limit: 100 });
      if (error || !rows || rows.length === 0) break;
      const users = [...new Set(rows.map((r) => r.user_id))];
      const { data: subs } = await supabaseAdmin.from("push_subscriptions").select("user_id,endpoint,p256dh,auth").in("user_id", users);
      if (!subs || subs.length === 0) continue;
      const jobs = rows.flatMap((row) => subs.filter((s) => s.user_id === row.user_id).map((sub) => ({ row, sub })));
      const gone = new Set<string>();
      for (let i = 0; i < jobs.length; i += 20) {
        await Promise.allSettled(jobs.slice(i, i + 20).map(async ({ row, sub }) => {
          if (!isPushEndpoint(sub.endpoint)) { gone.add(sub.endpoint); return; }
          const payload = await buildPushPayload(
            { data: { id: row.id, title: row.title, body: row.body, url: row.action_url ?? "/" }, options: { ttl: 86400 } },
            { endpoint: sub.endpoint, expirationTime: null, keys: { auth: sub.auth, p256dh: sub.p256dh } },
            vapid,
          );
          const res = await fetch(sub.endpoint, { method: "POST", headers: payload.headers, body: payload.body });
          if (res.status === 404 || res.status === 410) gone.add(sub.endpoint);
          else if (res.ok) sent++;
          else console.error("push rejected", res.status);
        }));
      }
      if (gone.size) await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", [...gone]);
    }
    return sent;
  } catch (e) {
    console.error("push dispatch failed", e);
    return 0;
  }
}

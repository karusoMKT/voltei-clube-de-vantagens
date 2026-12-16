import { supabase } from "@/integrations/supabase/client";
import { getPushPublicKey } from "@/lib/notifications.functions";
import { isIosDevice } from "@/lib/install-banner";

export type PushState = "unsupported" | "ios-install" | "denied" | "off" | "on";
const WORKER = "/push-sw.js";

function supported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function keyBytes(key: string) {
  const b64 = key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "=");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function browserSubscription() {
  const reg = await navigator.serviceWorker.getRegistration(WORKER);
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function getPushState(): Promise<PushState> {
  if (!supported()) {
    return typeof navigator !== "undefined" && isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints) ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const sub = await browserSubscription();
  if (!sub) return "off";
  const { data } = await supabase.from("push_subscriptions").select("id").eq("endpoint", sub.endpoint).maybeSingle();
  return data ? "on" : "off";
}

export async function enablePush(): Promise<{ ok: boolean; message: string }> {
  if (!supported()) return { ok: false, message: "Este navegador não recebe notificações." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, message: "Permita as notificações nas configurações do navegador." };
  try {
    const { key } = await getPushPublicKey();
    if (!key) return { ok: false, message: "As notificações no celular ainda não estão disponíveis." };
    const reg = await navigator.serviceWorker.register(WORKER);
    await navigator.serviceWorker.ready;
    const options = { userVisibleOnly: true, applicationServerKey: keyBytes(key) };
    let sub: PushSubscription;
    try { sub = await reg.pushManager.subscribe(options); }
    catch {
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      sub = await reg.pushManager.subscribe(options);
    }
    const json = sub.toJSON();
    const { error } = await supabase.rpc("salvar_push_subscription", {
      _endpoint: sub.endpoint, _p256dh: json.keys?.["p256dh"] ?? "", _auth: json.keys?.["auth"] ?? "",
    });
    if (error) { await sub.unsubscribe(); return { ok: false, message: error.message }; }
    return { ok: true, message: "Notificações ativadas neste celular!" };
  } catch {
    return { ok: false, message: "Não conseguimos ativar as notificações neste aparelho." };
  }
}

export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const sub = await browserSubscription();
  if (!sub) return;
  await supabase.rpc("remover_push_subscription", { _endpoint: sub.endpoint });
  await sub.unsubscribe();
}

/** Ao sair, o aparelho deixa de receber os avisos da conta; nunca atrasa a saída. */
export async function releasePush(): Promise<void> {
  try {
    await Promise.race([disablePush(), new Promise((resolve) => setTimeout(resolve, 2000))]);
  } catch { /* sair não depende disso */ }
}

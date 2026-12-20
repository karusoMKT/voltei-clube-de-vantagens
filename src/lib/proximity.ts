/**
 * Aviso por proximidade. A distância é calculada no aparelho do cliente; o banco
 * só recebe qual loja está perto e decide se o aviso pode ser criado
 * (avisar_loja_proxima). Os textos abaixo espelham os do banco para a tela e os testes.
 */
export const DEFAULT_RADIUS_METERS = 300;
export const MIN_RADIUS_METERS = 50;
export const MAX_RADIUS_METERS = 2000;
/** Nunca avisar a mesma loja mais de uma vez nesse intervalo. */
export const COOLDOWN_MS = 24 * 60 * 60 * 1000;
/** Leituras menos precisas que isso (ex.: localização por rede no computador) são ignoradas. */
export const MAX_ACCURACY_METERS = 500;
/** Intervalo mínimo entre duas consultas de localização com o app aberto. */
export const CHECK_INTERVAL_MS = 5 * 60 * 1000;
export const NEARBY_DEVICE_KEY = "voltei-nearby-device";
export const cooldownKey = (userId: string) => `voltei-nearby-last:${userId}`;

export type Coordinates = { latitude: number; longitude: number };
export type NearbyStore = Coordinates & { id: string; name: string; radius_meters: number; is_member: boolean };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distância em metros entre dois pontos (fórmula de Haversine). */
export function distanceMeters(a: Coordinates, b: Coordinates) {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Lojas dentro do próprio raio, da mais próxima para a mais distante. */
export function storesInRange<T extends NearbyStore>(position: Coordinates, stores: readonly T[]) {
  return stores
    .map((store) => ({ store, distance: distanceMeters(position, store) }))
    .filter(({ store, distance }) => distance <= store.radius_meters)
    .sort((a, b) => a.distance - b.distance);
}

/** Só avisa de novo depois de 24 horas do último aviso da mesma loja. */
export function canNotify(lastAt: number | null | undefined, now = Date.now()) {
  return !lastAt || now - lastAt >= COOLDOWN_MS;
}

/** Lê os últimos avisos guardados no aparelho, descartando os já vencidos ou inválidos. */
export function parseCooldowns(raw: string | null, now = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw) return out;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return out;
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof at === "number" && Number.isFinite(at) && !canNotify(at, now)) out[id] = at;
    }
  } catch { /* valor antigo ou corrompido: começa do zero */ }
  return out;
}

/** A loja mais próxima dentro do raio que ainda não foi avisada nas últimas 24 horas. */
export function nextStoreToNotify<T extends NearbyStore>(
  position: Coordinates, stores: readonly T[], cooldowns: Record<string, number>, now = Date.now(),
): T | null {
  return storesInRange(position, stores).find(({ store }) => canNotify(cooldowns[store.id], now))?.store ?? null;
}

export type ProximityContext = {
  name: string;
  member: boolean;
  /** Pontos que faltam para o próximo prêmio; null quando não há próximo prêmio. */
  missingPoints?: number | null;
  rewardName?: string | null;
  canRedeem?: boolean;
};

export const PROXIMITY_TITLE = "Você está pertinho!";

/** Texto do aviso: quem já participa vê o que falta para o prêmio; quem não participa é convidado a conhecer. */
export function proximityMessage(ctx: ProximityContext, alternate = false) {
  const opening = alternate ? `Olha quem está logo ali: ${ctx.name}! ` : `Ei! Você está pertinho da ${ctx.name}. `;
  if (!ctx.member) return `${opening}Passa lá e conhece as vantagens do clube.`;
  if (ctx.missingPoints && ctx.missingPoints > 0 && ctx.rewardName) {
    const missing = ctx.missingPoints === 1 ? "Falta 1 ponto para " : `Faltam ${ctx.missingPoints} pontos para `;
    return `${opening}${missing}${ctx.rewardName}. Que tal passar lá hoje?`;
  }
  if (ctx.canRedeem) return `${opening}Você já pode resgatar um prêmio. Que tal passar lá hoje?`;
  return `${opening}Que tal passar lá hoje para garantir seus pontos?`;
}

export type ProximityResult =
  | { notified: true; title: string; body: string; member: boolean; companyId: string }
  | { notified: false; reason: string };

/** Interpreta a resposta do banco sem confiar no formato. */
export function readProximityResult(data: unknown): ProximityResult {
  if (!data || typeof data !== "object") return { notified: false, reason: "invalid" };
  const r = data as Record<string, unknown>;
  const body = r["body"]; const companyId = r["company_id"]; const title = r["title"];
  if (r["notified"] === true && typeof body === "string" && typeof companyId === "string") {
    return { notified: true, title: typeof title === "string" ? title : PROXIMITY_TITLE, body, member: r["member"] === true, companyId };
  }
  const reason = r["reason"];
  return { notified: false, reason: typeof reason === "string" ? reason : "invalid" };
}

// ---------- Localização da loja (dono) ----------
export type StoreLocation = { latitude: number | null; longitude: number | null; radius: number };

const toNumber = (value: string) => Number(value.trim().replace(",", "."));

/** Valida o que o dono digitou; latitude e longitude vazias removem o ponto da loja. */
export function parseStoreLocation(input: { latitude: string; longitude: string; radius: string }):
  { ok: true; value: StoreLocation } | { ok: false; message: string } {
  const radius = toNumber(input.radius);
  if (!input.radius.trim() || !Number.isInteger(radius) || radius < MIN_RADIUS_METERS || radius > MAX_RADIUS_METERS) {
    return { ok: false, message: `O raio deve ficar entre ${MIN_RADIUS_METERS} e ${MAX_RADIUS_METERS} metros.` };
  }
  const hasLat = input.latitude.trim() !== ""; const hasLon = input.longitude.trim() !== "";
  if (!hasLat && !hasLon) return { ok: true, value: { latitude: null, longitude: null, radius } };
  if (hasLat !== hasLon) return { ok: false, message: "Informe latitude e longitude juntas." };
  const latitude = toNumber(input.latitude); const longitude = toNumber(input.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return { ok: false, message: "Latitude inválida." };
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return { ok: false, message: "Longitude inválida." };
  return { ok: true, value: { latitude, longitude, radius } };
}

// ---------- Localização do aparelho ----------
export type DevicePosition = Coordinates & { accuracy: number };

/** Pede a localização atual do aparelho; o navegador mostra o pedido de permissão na primeira vez. */
export function currentPosition(): Promise<DevicePosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) { reject(new Error("unsupported")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? "denied" : "unavailable")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 120000 },
    );
  });
}

export function locationErrorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  if (code === "denied") return "A localização está bloqueada. Libere nas configurações do navegador para ativar.";
  if (code === "unsupported") return "Este aparelho não informa a localização.";
  return "Não conseguimos pegar sua localização agora. Tente de novo em um lugar aberto.";
}

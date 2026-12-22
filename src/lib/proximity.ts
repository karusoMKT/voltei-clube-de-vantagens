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

const MEMBER_MESSAGES = [
  "Ei, tá passando pertinho da {loja}! Vai passar direto mesmo ou vai garantir seus pontos? 😉",
  "Olha quem tá logo ali: {loja}! Faltam só {pontos} pts pro seu próximo prêmio. Passa lá!",
  "Deu a hora de uma paradinha na {loja}! Você tá bem perto — aproveita pra pontuar hoje.",
  "Seu prêmio na {loja} tá quase no bolso (faltam {pontos} pts). E você já tá do lado!",
  "Passando perto da {loja}? Dá um pulo lá, mostra seu QR e soma mais pontos no seu clube!",
] as const;

const VISITOR_MESSAGES = [
  "Olha só quem tá aqui pertinho: {loja}! Passa lá pra conhecer e já começar a juntar pontos.",
  "Você tá do lado de uma loja parceira do Voltei! Que tal conhecer a {loja} hoje?",
  "Passando pela região? A {loja} faz parte do clube — entra lá pra conhecer e já pontuar!",
  "Se bater a curiosidade, a {loja} tá logo ali do lado e tem vantagens pro pessoal do Voltei.",
  "Dica rápida de quem tá perto: a {loja} tá te esperando! Passa lá e entra pro clube deles.",
] as const;

/**
 * Sorteia uma única frase por aviso. O banco faz a mesma escolha e devolve o texto
 * já salvo no sino; assim o banner nunca sorteia uma segunda frase para o mesmo disparo.
 */
export function proximityMessage(ctx: ProximityContext, random: () => number = Math.random) {
  const hasMissingPoints = typeof ctx.missingPoints === "number" && ctx.missingPoints > 0;
  const templates = ctx.member
    ? MEMBER_MESSAGES.filter((template) => hasMissingPoints || !template.includes("{pontos}"))
    : VISITOR_MESSAGES;
  const index = Math.min(templates.length - 1, Math.max(0, Math.floor(random() * templates.length)));
  const template = templates[index] ?? templates[0] ?? "";
  return template
    .replaceAll("{loja}", ctx.name)
    .replaceAll("{pontos}", String(ctx.missingPoints ?? 0));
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

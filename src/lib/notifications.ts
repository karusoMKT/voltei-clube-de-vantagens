/**
 * Regras das notificações do Voltei. Os avisos são criados no banco (gatilhos e
 * resumo semanal); este arquivo espelha as mesmas regras para a tela e os testes.
 */
export type Audience = "cliente" | "empresa";

export type NotificationCategory =
  | "new_rewards" | "new_promotions" | "new_stores"
  | "member_milestones" | "weekly_ranking" | "weekly_rewards";

export type NotificationPrefs = Record<NotificationCategory, boolean>;

export const CATEGORIES: Record<Audience, { key: NotificationCategory; label: string; hint: string }[]> = {
  cliente: [
    { key: "new_rewards", label: "Novos prêmios", hint: "Quando uma loja sua cadastrar um prêmio." },
    { key: "new_promotions", label: "Novas promoções", hint: "Quando uma loja sua publicar uma promoção." },
    { key: "new_stores", label: "Novas lojas na cidade", hint: "Quando uma loja nova entrar no clube na sua cidade." },
  ],
  empresa: [
    { key: "member_milestones", label: "Marcos de clientes", hint: "Ao chegar a 50, 100, 250, 500 clientes no clube." },
    { key: "weekly_ranking", label: "Ranking semanal", hint: "Quem mais comprou na semana, toda segunda-feira." },
    { key: "weekly_rewards", label: "Resumo de prêmios da semana", hint: "Prêmios resgatados e pontos da semana." },
  ],
};

/** O aviso de proximidade fica fora das categorias: usa a localização e só liga a pedido do cliente. */
export type PrefKey = NotificationCategory | "nearby_stores";
export type StoredPrefs = Partial<Record<PrefKey, boolean>>;

/** Sem preferência salva, o aviso de proximidade fica desligado. */
export function wantsNearby(prefs: StoredPrefs | null | undefined) {
  return prefs?.nearby_stores ?? false;
}

/** Sem preferência salva, todo aviso fica ligado. */
export function wantsNotification(prefs: Partial<NotificationPrefs> | null | undefined, category: NotificationCategory) {
  return prefs?.[category] ?? true;
}

// ---------- Marcos de clientes ----------
export const MILESTONES = [50, 100, 250, 500, 1000, 2500, 5000] as const;

/** Maior marco atingido que ainda não foi registrado; null quando não há marco novo. */
export function newMilestone(memberCount: number, reached: readonly number[]): number | null {
  const fresh = MILESTONES.filter((m) => memberCount >= m && !reached.includes(m));
  return fresh.length ? Math.max(...fresh) : null;
}

// ---------- Destinatários ----------
const cityKey = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

type Person = { id: string; role: string; prefs?: Partial<NotificationPrefs> | null };

/** Novo prêmio ou promoção: só clientes que participam da loja e deixaram o aviso ligado. */
export function memberRecipients(
  people: Person[], memberIds: readonly string[], category: "new_rewards" | "new_promotions", storeActive = true,
): string[] {
  if (!storeActive) return [];
  const members = new Set(memberIds);
  return people.filter((p) => p.role === "cliente" && members.has(p.id) && wantsNotification(p.prefs, category)).map((p) => p.id);
}

/** Nova loja: clientes da mesma cidade que ainda não participam e ainda não foram avisados dessa loja. */
export function newStoreRecipients(
  people: (Person & { city: string | null })[],
  store: { id: string; city: string | null; active: boolean },
  memberIds: readonly string[], alreadyNotified: readonly string[] = [],
): string[] {
  const key = cityKey(store.city);
  if (!store.active || !key) return [];
  const skip = new Set([...memberIds, ...alreadyNotified]);
  return people
    .filter((p) => p.role === "cliente" && cityKey(p.city) === key && !skip.has(p.id) && wantsNotification(p.prefs, "new_stores"))
    .map((p) => p.id);
}

/** Avisos da loja vão só para os donos dela. */
export function ownerRecipients(
  staff: (Person & { companyId: string | null })[], companyId: string,
  category: "member_milestones" | "weekly_ranking" | "weekly_rewards",
): string[] {
  return staff.filter((s) => s.role === "dono" && s.companyId === companyId && wantsNotification(s.prefs, category)).map((s) => s.id);
}

// ---------- Leitura ----------
export type AppNotification = {
  id: string; type: string; title: string; body: string;
  action_url: string | null; metadata: unknown; read_at: string | null; created_at: string;
};

export const unreadCount = (list: readonly { read_at: string | null }[]) => list.filter((n) => !n.read_at).length;
export const badgeLabel = (count: number) => (count > 9 ? "9+" : String(count));

export function markRead<T extends { id: string; read_at: string | null }>(list: readonly T[], id: string | null, now = new Date().toISOString()): T[] {
  return list.map((n) => (!n.read_at && (id === null || n.id === id) ? { ...n, read_at: now } : n));
}

// ---------- Destino ao tocar ----------
const TARGETS = {
  cliente: ["/cliente", "/cliente/premios", "/cliente/vitrine"],
  empresa: ["/empresa", "/empresa/resumo", "/empresa/premios", "/empresa/promocoes"],
} as const;
export type NotificationTarget = (typeof TARGETS)[Audience][number];

/** Só abre telas conhecidas da própria área; qualquer outro endereço é ignorado. */
export function notificationTarget(url: string | null | undefined, audience: Audience): NotificationTarget | null {
  const list: readonly string[] = TARGETS[audience];
  return url && list.includes(url) ? (url as NotificationTarget) : null;
}

export function notificationCompanyId(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const id = (metadata as Record<string, unknown>)["company_id"];
  return typeof id === "string" ? id : null;
}

// ---------- Envio para o celular ----------
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];

/** Só enviamos para os serviços de notificação dos navegadores. */
export function isPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch { return false; }
}

export function timeAgo(iso: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

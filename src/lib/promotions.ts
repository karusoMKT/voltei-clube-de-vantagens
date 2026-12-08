import { z } from "zod";

export const PROMO_LIMIT = 3;
export type PromoKind = "pontos_dobro" | "desconto" | "brinde" | "leve_pague";
export const PROMO_KINDS: { value: PromoKind; label: string }[] = [
  { value: "pontos_dobro", label: "Pontos em dobro" },
  { value: "desconto", label: "Desconto" },
  { value: "brinde", label: "Brinde" },
  { value: "leve_pague", label: "Leve X Pague Y" },
];

export type PromoBadgeInput = {
  kind: string; discount_type?: string | null; discount_value?: number | null;
  gift?: string | null; buy_qty?: number | null; pay_qty?: number | null;
};

/** Texto curto da etiqueta amarela: "Pontos em dobro", "30% off", "Leve 2 pague 1"... */
export function promoBadge(p: PromoBadgeInput) {
  switch (p.kind) {
    case "pontos_dobro": return "Pontos em dobro";
    case "desconto": {
      const v = Number(p.discount_value ?? 0);
      return p.discount_type === "reais"
        ? `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })} off`
        : `${v.toLocaleString("pt-BR")}% off`;
    }
    case "brinde": return p.gift ? `Brinde: ${p.gift}` : "Brinde";
    case "leve_pague": return `Leve ${p.buy_qty ?? "?"} pague ${p.pay_qty ?? "?"}`;
    default: return "Promoção";
  }
}

export type PromoStatus = "rascunho" | "ativa" | "agendada" | "encerrada" | "esgotada";
export function promoStatus(
  p: { status: string; starts_at: string; ends_at: string; max_uses: number | null; uses_count: number },
  now = new Date(),
): PromoStatus {
  if (p.status === "rascunho") return "rascunho";
  if (p.status === "encerrada" || new Date(p.ends_at) <= now) return "encerrada";
  if (p.max_uses != null && p.uses_count >= p.max_uses) return "esgotada";
  if (new Date(p.starts_at) > now) return "agendada";
  return "ativa";
}
export const statusLabel: Record<PromoStatus, string> = {
  rascunho: "Rascunho", ativa: "Ativa", agendada: "Agendada", encerrada: "Encerrada", esgotada: "Esgotada",
};
/** Conta para o limite de 3 (ativas ou agendadas que ainda não acabaram). */
export const countsTowardLimit = (s: PromoStatus) => s === "ativa" || s === "agendada";

const optInt = (max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : Number(v)),
    z.number().int(msg).min(1, msg).max(max, msg).nullable());

export const promotionSchema = z.object({
  title: z.string().trim().min(2, "Digite o título da promoção.").max(60, "Título de até 60 letras."),
  kind: z.enum(["pontos_dobro", "desconto", "brinde", "leve_pague"]),
  discountType: z.enum(["percent", "reais"]).default("percent"),
  discountValue: z.preprocess((v) => (v === "" || v == null ? null : Number(String(v).replace(",", "."))), z.number().nullable()),
  gift: z.string().trim().max(80, "Brinde de até 80 letras.").default(""),
  buyQty: optInt(100, "Confira o Leve X."),
  payQty: optInt(100, "Confira o Pague Y."),
  description: z.string().trim().max(300, "Descrição de até 300 letras.").default(""),
  startsAt: z.string().min(1, "Escolha o início."),
  endsAt: z.string().min(1, "Escolha até quando vale."),
  maxUses: optInt(1000000, "Limite de usos inválido."),
  perCustomerLimit: z.coerce.number().int("Use um número inteiro.").min(1, "Mínimo 1 por cliente.").max(100, "Máximo 100 por cliente."),
  publish: z.boolean(),
}).superRefine((d, ctx) => {
  if (d.kind === "desconto") {
    const v = d.discountValue;
    if (v == null || !Number.isFinite(v) || v <= 0 || (d.discountType === "percent" && v > 100))
      ctx.addIssue({ code: "custom", path: ["discountValue"], message: d.discountType === "percent" ? "Use um desconto de 1% a 100%." : "Digite o valor do desconto." });
  }
  if (d.kind === "brinde" && !d.gift) ctx.addIssue({ code: "custom", path: ["gift"], message: "Diga qual é o brinde." });
  if (d.kind === "leve_pague" && (d.buyQty == null || d.payQty == null || d.buyQty <= d.payQty))
    ctx.addIssue({ code: "custom", path: ["buyQty"], message: "No Leve X Pague Y, o X precisa ser maior que o Y." });
  const s = new Date(d.startsAt).getTime(), e = new Date(d.endsAt).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "O término precisa ser depois do início." });
  else if (e <= Date.now()) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "O término precisa ser no futuro." });
});
export type PromotionInput = z.input<typeof promotionSchema>;

export const fmtValidade = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
};

/** Valor para <input type="datetime-local"> no fuso do aparelho. */
export const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

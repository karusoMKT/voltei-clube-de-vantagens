import { z } from "zod";

export const INACTIVE_OPTIONS = [15, 30, 60] as const;
export const RECOVERY_WINDOW_DAYS = 14;
const DAY = 86400000;

export const premiumSummarySchema = z.object({
  month: z.string(), inactiveDays: z.number(), monthlyFee: z.coerce.number(),
  recoveredSales: z.coerce.number(), returnedCustomers: z.number(), redemptions: z.number(),
  ranking: z.array(z.object({ id: z.string(), name: z.string().nullable(), spent: z.coerce.number() })),
  inactive: z.array(z.object({ id: z.string(), name: z.string().nullable(), phone: z.string().nullable(), balance: z.number(), lastPurchase: z.string().nullable(), lastContact: z.string().nullable() })),
});
export type PremiumSummary = z.infer<typeof premiumSummarySchema>;

export const awardSchema = z.union([
  z.object({ kind: z.literal("points"), points: z.coerce.number().int("Use pontos inteiros.").min(1, "Dê pelo menos 1 ponto.").max(10000, "Máximo de 10.000 pontos.") }),
  z.object({ kind: z.literal("reward"), rewardId: z.string().uuid("Escolha um prêmio.") }),
]);

/** Retorno = vendas recuperadas ÷ mensalidade, com 1 casa decimal. */
export function returnMultiple(sales: number, fee: number) {
  if (!(fee > 0)) return 0;
  return Math.round((sales / fee) * 10) / 10;
}

/**
 * Espelho do cálculo do banco (resumo_premium), usado nos testes:
 * a ação só vale se o cliente estava sem comprar há `inactiveDays` dias;
 * conta só a primeira compra até 14 dias depois de cada ação, sem repetir compra.
 */
export function recoveredSales(input: {
  joinedAt: number; inactiveDays: number; monthStart: number; monthEnd: number;
  actions: number[]; purchases: { at: number; amount: number }[];
}) {
  const buys = [...input.purchases].sort((a, b) => a.at - b.at);
  const counted = new Set<number>();
  for (const action of input.actions) {
    const before = buys.filter((b) => b.at < action).at(-1)?.at ?? input.joinedAt;
    if (before > action - input.inactiveDays * DAY) continue;
    const idx = buys.findIndex((b) => b.at > action && b.at <= action + RECOVERY_WINDOW_DAYS * DAY);
    const first = buys[idx];
    if (first && first.at >= input.monthStart && first.at < input.monthEnd) counted.add(idx);
  }
  return [...counted].reduce((s, i) => s + (buys[i]?.amount ?? 0), 0);
}

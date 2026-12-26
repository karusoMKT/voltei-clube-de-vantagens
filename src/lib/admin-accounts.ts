import { mrr, normalizePlan, type PlanId } from "./plans";

export type BillingType = "primary" | "additional";
export const BILLING_LABEL: Record<BillingType, string> = { primary: "Principal", additional: "Unidade adicional" };
/** Registros sem o campo contam como unidade principal. */
export const billingType = (value: string | null | undefined): BillingType => value === "additional" ? "additional" : "primary";

export type AccountOwner = { userId: string; name: string };
export type AccountUnit = { id: string; plan: string; active: boolean; monthly_fee: number; billing_type?: string | null; owners: readonly AccountOwner[] };
export type Account<T extends AccountUnit> = { key: string; owner: AccountOwner | null; units: T[]; subtotal: number };

/** Uma conta por dono (principal primeiro); lojas sem dono ficam cada uma na sua conta. */
export function groupByOwner<T extends AccountUnit>(companies: readonly T[]): Account<T>[] {
  const owned = new Map<string, Account<T>>();
  const unowned: Account<T>[] = [];
  for (const company of companies) {
    const owner = company.owners[0];
    if (!owner) { unowned.push({ key: `loja:${company.id}`, owner: null, units: [company], subtotal: 0 }); continue; }
    const account = owned.get(owner.userId) ?? { key: `dono:${owner.userId}`, owner: { userId: owner.userId, name: owner.name }, units: [], subtotal: 0 };
    account.units.push(company);
    owned.set(owner.userId, account);
  }
  return [...owned.values(), ...unowned].map((account) => ({
    ...account,
    units: [...account.units].sort((a, b) => Number(billingType(a.billing_type) === "additional") - Number(billingType(b.billing_type) === "additional")),
    subtotal: mrr(account.units),
  }));
}

/** Planos contam só unidades principais ativas; adicionais ativas aparecem à parte. */
export function planCounts(companies: readonly AccountUnit[]): Record<PlanId, number> & { additional: number } {
  const counts = { basic: 0, premium: 0, additional: 0 };
  for (const company of companies) {
    if (!company.active) continue;
    if (billingType(company.billing_type) === "additional") { counts.additional += 1; continue; }
    const plan = normalizePlan(company.plan);
    if (plan === "basic" || plan === "premium") counts[plan] += 1;
  }
  return counts;
}

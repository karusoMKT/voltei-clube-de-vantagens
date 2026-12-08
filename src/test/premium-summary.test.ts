import { describe, expect, it } from "vitest";
import { awardSchema, recoveredSales, returnMultiple } from "@/lib/premium-summary";

const D = 86400000;
const t0 = Date.UTC(2026, 11, 1);
const base = { joinedAt: t0 - 100 * D, inactiveDays: 30, monthStart: t0, monthEnd: t0 + 31 * D };

describe("vendas recuperadas", () => {
  it("conta compra até 14 dias após chamar um cliente sumido", () => {
    expect(recoveredSales({ ...base, actions: [t0 + 2 * D], purchases: [{ at: t0 - 60 * D, amount: 50 }, { at: t0 + 10 * D, amount: 80 }] })).toBe(80);
  });
  it("não conta compra depois de 14 dias", () => {
    expect(recoveredSales({ ...base, actions: [t0 + 2 * D], purchases: [{ at: t0 + 17 * D, amount: 80 }] })).toBe(0);
  });
  it("não conta quem não estava sumido", () => {
    expect(recoveredSales({ ...base, actions: [t0 + 2 * D], purchases: [{ at: t0 - 5 * D, amount: 50 }, { at: t0 + 4 * D, amount: 80 }] })).toBe(0);
  });
  it("conta só a primeira compra, uma vez, mesmo com duas ações", () => {
    expect(recoveredSales({ ...base, actions: [t0 + 1 * D, t0 + 2 * D], purchases: [{ at: t0 + 5 * D, amount: 80 }, { at: t0 + 6 * D, amount: 40 }] })).toBe(80);
  });
  it("sem ação não há venda recuperada", () => {
    expect(recoveredSales({ ...base, actions: [], purchases: [{ at: t0 + 5 * D, amount: 80 }] })).toBe(0);
  });
  it("retorno é vendas ÷ mensalidade", () => {
    expect(returnMultiple(1280, 147)).toBe(8.7);
    expect(returnMultiple(100, 0)).toBe(0);
  });
});

describe("premiar no ranking", () => {
  it("aceita pontos de 1 a 10.000 ou um prêmio", () => {
    expect(awardSchema.safeParse({ kind: "points", points: "50" }).success).toBe(true);
    expect(awardSchema.safeParse({ kind: "points", points: 0 }).success).toBe(false);
    expect(awardSchema.safeParse({ kind: "points", points: 10001 }).success).toBe(false);
    expect(awardSchema.safeParse({ kind: "reward", rewardId: "x" }).success).toBe(false);
  });
});

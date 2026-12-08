import { describe, expect, it } from "vitest";
import { promoBadge, promoStatus, promotionSchema, countsTowardLimit } from "@/lib/promotions";

const future = new Date(Date.now() + 86400000).toISOString();
const base = { title: "Hoje tudo vale 2x", kind: "pontos_dobro" as const, startsAt: new Date().toISOString(), endsAt: future, perCustomerLimit: 1, publish: true };

describe("promoções", () => {
  it("monta a etiqueta por tipo", () => {
    expect(promoBadge({ kind: "pontos_dobro" })).toBe("Pontos em dobro");
    expect(promoBadge({ kind: "desconto", discount_type: "percent", discount_value: 30 })).toBe("30% off");
    expect(promoBadge({ kind: "leve_pague", buy_qty: 2, pay_qty: 1 })).toBe("Leve 2 pague 1");
  });
  it("vencida, encerrada ou esgotada sai da vitrine", () => {
    const p = { status: "ativa", starts_at: new Date(Date.now() - 1000).toISOString(), ends_at: future, max_uses: 50, uses_count: 0 };
    expect(promoStatus(p)).toBe("ativa");
    expect(promoStatus({ ...p, uses_count: 50 })).toBe("esgotada");
    expect(promoStatus({ ...p, ends_at: new Date(Date.now() - 1).toISOString() })).toBe("encerrada");
    expect(promoStatus({ ...p, status: "encerrada" })).toBe("encerrada");
    expect(countsTowardLimit(promoStatus({ ...p, uses_count: 50 }))).toBe(false);
  });
  it("valida o formulário", () => {
    expect(promotionSchema.safeParse(base).success).toBe(true);
    expect(promotionSchema.safeParse({ ...base, endsAt: base.startsAt }).success).toBe(false);
    expect(promotionSchema.safeParse({ ...base, kind: "desconto", discountType: "percent", discountValue: "120" }).success).toBe(false);
    expect(promotionSchema.safeParse({ ...base, kind: "leve_pague", buyQty: 1, payQty: 1 }).success).toBe(false);
    expect(promotionSchema.safeParse({ ...base, perCustomerLimit: 0 }).success).toBe(false);
  });
});

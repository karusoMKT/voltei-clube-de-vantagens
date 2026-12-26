import { beforeEach, describe, expect, it, vi } from "vitest";
const { from, eq, order } = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
import { loadOwnerUnits, ownerLinkSchema, rememberOwnerUnit, resolveOwnerUnit, unitStorageKey, type OwnerUnit } from "@/lib/owner-units";
const units: OwnerUnit[] = [
  { id: "a", name: "Loja Ilhéus", city: "Ilhéus", plan: "basic", logo_url: null },
  { id: "b", name: "Loja Itabuna", city: "Itabuna", plan: "premium", logo_url: null },
];
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  const query = { select: vi.fn(() => query), eq, order };
  eq.mockReturnValue(query); from.mockReturnValue(query);
  order.mockResolvedValue({ data: units.map((u) => ({ companies: u })), error: null });
});
describe("unidade autorizada do dono", () => {
  it("preserva a única loja e recusa um ID salvo de outra loja", () => {
    expect(resolveOwnerUnit([units[0]!], "fora")?.id).toBe("a");
    expect(resolveOwnerUnit([], "a")).toBeNull();
  });
  it("restaura a unidade selecionada apenas se ainda estiver vinculada", () => {
    expect(resolveOwnerUnit(units, "b", "a")?.id).toBe("b");
    expect(resolveOwnerUnit(units, "removida", "a")?.id).toBe("a");
    expect(resolveOwnerUnit([units[1]!], "a", "a")?.id).toBe("b");
  });
  it("busca vínculos do usuário atual, não usa localStorage como autorização", async () => {
    localStorage.setItem(unitStorageKey("dono-a"), "invasora");
    const result = await loadOwnerUnits("dono-a", "a");
    expect(from).toHaveBeenCalledWith("company_owners");
    expect(eq).toHaveBeenCalledWith("user_id", "dono-a");
    expect(result.active?.id).toBe("a");
  });
  it("lembra a seleção separadamente por usuário", async () => {
    rememberOwnerUnit("dono-b", "b");
    expect(localStorage.getItem(unitStorageKey("dono-b"))).toBe("b");
    expect((await loadOwnerUnits("dono-b", "a")).active?.id).toBe("b");
    expect((await loadOwnerUnits("outro-dono", "a")).active?.id).toBe("a");
  });
  it("bloqueia o painel se não puder validar os vínculos", async () => {
    order.mockResolvedValue({ data: null, error: { message: "offline" } });
    await expect(loadOwnerUnits("dono", "a")).rejects.toThrow("conferir suas unidades");
  });
  it("ignora unidades que a RLS não permite consultar", async () => {
    order.mockResolvedValue({ data: [{ companies: null }], error: null });
    expect((await loadOwnerUnits("sem-acesso", "a")).active).toBeNull();
  });
  it("vínculo exige identificadores válidos de dono e unidade", () => {
    expect(ownerLinkSchema.safeParse({ userId: "invalido", companyId: "a" }).success).toBe(false);
    expect(ownerLinkSchema.safeParse({ userId: "00000000-0000-4000-8000-000000000001", companyId: "00000000-0000-4000-8000-000000000002" }).success).toBe(true);
  });
});

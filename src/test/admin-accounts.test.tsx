import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/components/CompanyLogo", () => ({ CompanyLogo: () => null }));
import { AdminAccounts, type AdminCompany } from "@/components/AdminAccounts";
import { groupByOwner, planCounts } from "@/lib/admin-accounts";
import { companySchema, mrr } from "@/lib/plans";

const ana = { userId: "ana", name: "Ana", unitCount: 2 };
function company(over: Partial<AdminCompany> & { id: string; name: string }): AdminCompany {
  return { slug: over.id, plan: "premium", active: true, monthly_fee: 147, billing_type: "primary", hasOwner: true, owners: [ana], logo_url: null, city: "Ilhéus", state: "BA", address: null, ...over };
}
// A adicional vem antes na lista para provar que a principal sobe para o topo da conta.
const companies = [
  company({ id: "itabuna", name: "Oggi Itabuna", city: "Itabuna", billing_type: "additional", monthly_fee: 40 }),
  company({ id: "ilheus", name: "Oggi Ilhéus" }),
  company({ id: "padaria", name: "Padaria Sol", plan: "basic", monthly_fee: 97, owners: [{ userId: "bia", name: "Bia", unitCount: 1 }] }),
  company({ id: "nova", name: "Loja Nova", plan: "basic", monthly_fee: 97, hasOwner: false, owners: [] }),
];
const handlers = () => ({ onEdit: vi.fn(), onRemove: vi.fn(), onAddUnit: vi.fn(), onLinkStore: vi.fn(), onCreateOwner: vi.fn(), onLinkOwner: vi.fn() });
afterEach(cleanup);

describe("contas agrupadas por dono", () => {
  it("junta as lojas do mesmo dono em uma conta, com a principal primeiro", () => {
    const accounts = groupByOwner(companies);
    expect(accounts.map((a) => a.owner?.name ?? null)).toEqual(["Ana", "Bia", null]);
    expect(accounts[0]?.units.map((u) => u.id)).toEqual(["ilheus", "itabuna"]);
  });
  it("subtotal da conta soma o plano da principal com a taxa da adicional", () => {
    expect(groupByOwner(companies)[0]?.subtotal).toBe(187);
  });
  it("unidade inativa não entra no subtotal", () => {
    const paused = companies.map((c) => c.id === "itabuna" ? { ...c, active: false } : c);
    expect(groupByOwner(paused)[0]?.subtotal).toBe(147);
  });
  it("MRR total soma unidades principais e taxas das adicionais", () => {
    expect(mrr(companies)).toBe(147 + 40 + 97 + 97);
  });
  it("contagem de planos considera só as principais e separa as adicionais", () => {
    expect(planCounts(companies)).toEqual({ basic: 2, premium: 1, additional: 1 });
    expect(planCounts(companies.map((c) => ({ ...c, active: false })))).toEqual({ basic: 0, premium: 0, additional: 0 });
  });
  it("cadastro aceita só principal ou adicional e assume principal", () => {
    const base = { name: "Loja", slug: "loja", plan: "basic", monthlyFee: 97 };
    expect(companySchema.parse(base).billingType).toBe("primary");
    expect(companySchema.parse({ ...base, billingType: "additional" }).billingType).toBe("additional");
    expect(companySchema.safeParse({ ...base, billingType: "gratis" }).success).toBe(false);
  });
});

describe("tela de contas da Administração", () => {
  it("mostra um card por dono com unidades, subtotal e etiquetas de cobrança", () => {
    render(<AdminAccounts companies={companies} {...handlers()} />);
    const account = screen.getByRole("listitem", { name: "Conta de Ana" });
    expect(within(account).getByText("2 unidades")).toBeTruthy();
    expect(within(account).getByText(/R\$\s187,00\/mês/)).toBeTruthy();
    expect(within(account).getAllByRole("button", { name: "Adicionar unidade" })).toHaveLength(1);
    const main = within(account).getByRole("listitem", { name: "Oggi Ilhéus" });
    expect(within(main).getByText("Principal")).toBeTruthy();
    expect(within(main).getByText(/Plano Premium/)).toBeTruthy();
    const extra = within(account).getByRole("listitem", { name: "Oggi Itabuna" });
    expect(within(extra).getByText("Unidade adicional")).toBeTruthy();
    expect(within(extra).getByText(/Taxa de manutenção/)).toBeTruthy();
    expect(within(extra).getByText(/R\$\s40,00\/mês/)).toBeTruthy();
    expect(within(screen.getByRole("listitem", { name: "Conta de Bia" })).getByText("1 unidade")).toBeTruthy();
  });
  it("adicionar unidade e vincular loja usam o perfil do dono daquela conta", () => {
    const h = handlers();
    render(<AdminAccounts companies={companies} {...h} />);
    const account = screen.getByRole("listitem", { name: "Conta de Ana" });
    fireEvent.click(within(account).getByRole("button", { name: "Adicionar unidade" }));
    expect(h.onAddUnit).toHaveBeenCalledWith({ userId: "ana", name: "Ana" });
    fireEvent.click(within(account).getByRole("button", { name: "Vincular loja existente" }));
    expect(h.onLinkStore).toHaveBeenCalledWith({ userId: "ana", name: "Ana" });
  });
  it("editar e excluir ficam na linha da unidade", () => {
    const h = handlers();
    render(<AdminAccounts companies={companies} {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Oggi Itabuna" }));
    expect(h.onEdit.mock.calls[0]?.[0].id).toBe("itabuna");
    fireEvent.click(screen.getByRole("button", { name: "Excluir Oggi Ilhéus" }));
    expect(h.onRemove.mock.calls[0]?.[0].id).toBe("ilheus");
  });
  it("loja sem dono oferece criar acesso ou vincular dono, sem adicionar unidade", () => {
    const h = handlers();
    render(<AdminAccounts companies={companies} {...h} />);
    const account = screen.getByRole("listitem", { name: "Conta de Sem dono" });
    expect(within(account).queryByRole("button", { name: "Adicionar unidade" })).toBeNull();
    fireEvent.click(within(account).getByRole("button", { name: "Criar acesso do dono" }));
    expect(h.onCreateOwner.mock.calls[0]?.[0].id).toBe("nova");
    fireEvent.click(within(account).getByRole("button", { name: "Vincular dono existente" }));
    expect(h.onLinkOwner.mock.calls[0]?.[0].id).toBe("nova");
  });
});

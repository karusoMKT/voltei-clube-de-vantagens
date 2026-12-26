import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { search, link } = vi.hoisted(() => ({ search: vi.fn(), link: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/admin.functions", () => ({ searchOwners: search, linkOwner: link }));
import { AddOwnerUnit, LinkExistingOwner } from "@/components/AdminOwnerUnits";
const owner = { userId: "owner-1", name: "Ana" };
const companies = [{ id: "a", name: "Loja A", city: "Ilhéus", owners: [owner] }, { id: "b", name: "Loja B", city: "Itabuna", owners: [] }];
function mount(children: React.ReactNode) { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>); }
beforeEach(() => { vi.clearAllMocks(); search.mockResolvedValue([{ user_id: "owner-1", full_name: "Ana", phone: "", email: "ana@example.com", unit_count: 1 }]); link.mockResolvedValue({ ok: true }); });
afterEach(cleanup);
describe("vínculo administrativo de lojas", () => {
  it("busca o dono existente e vincula a unidade escolhida sem criar outro login", async () => {
    const close = vi.fn();
    mount(<LinkExistingOwner companyId="b" companyName="Loja B" onClose={close} />);
    fireEvent.change(screen.getByLabelText("Buscar dono por nome ou e-mail"), { target: { value: "ana@example.com" } });
    await waitFor(() => expect(search).toHaveBeenCalledWith({ data: { query: "ana@example.com" } }));
    fireEvent.click(await screen.findByRole("button", { name: /Ana · 1 unidade/ }));
    fireEvent.click(screen.getByRole("button", { name: "Vincular unidade" }));
    await waitFor(() => expect(link).toHaveBeenCalledWith({ data: { userId: "owner-1", companyId: "b" } }));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
  });
  it("só oferece unidades ainda não vinculadas ao perfil", async () => {
    mount(<AddOwnerUnit owner={owner} companies={companies} onClose={vi.fn()} onNew={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /Loja A/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Loja B · Itabuna" }));
    await waitFor(() => expect(link).toHaveBeenCalledWith({ data: { userId: "owner-1", companyId: "b" } }));
  });
  it("permite cadastrar nova loja para o perfil já escolhido", () => {
    const onNew = vi.fn(); mount(<AddOwnerUnit owner={owner} companies={companies} onClose={vi.fn()} onNew={onNew} />);
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar nova loja para este dono" }));
    expect(onNew).toHaveBeenCalledOnce();
  });
  it("mantém a tela aberta quando o banco recusa o vínculo", async () => {
    link.mockRejectedValue(new Error("Somente o admin pode vincular lojas."));
    const close = vi.fn(); mount(<AddOwnerUnit owner={owner} companies={companies} onClose={close} onNew={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Loja B · Itabuna" }));
    await waitFor(() => expect(link).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
  });
});

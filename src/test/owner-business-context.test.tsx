import { useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { invalidate, from } = vi.hoisted(() => ({ invalidate: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => ({ invalidate }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
import { OwnerBusinessProvider, OwnerUnitSelector, useOwnerBusiness } from "@/components/OwnerBusinessContext";
import { unitStorageKey, type OwnerUnit } from "@/lib/owner-units";
const units: OwnerUnit[] = [{ id: "a", name: "Ilhéus", city: "Ilhéus", plan: "basic", logo_url: null }, { id: "b", name: "Itabuna", city: "Itabuna", plan: "premium", logo_url: null }];
function Panel() {
  const { activeBusinessId, selectUnit } = useOwnerBusiness();
  const [draft, setDraft] = useState("");
  const { data } = useQuery({ queryKey: ["empresa", "clientes", activeBusinessId], queryFn: async () => `Clientes ${activeBusinessId}` });
  return <><OwnerUnitSelector /><p>{data}</p><input aria-label="Valor da compra" value={draft} onChange={(e) => setDraft(e.target.value)} /><button onClick={() => void selectUnit("b")}>Trocar</button><button onClick={() => void selectUnit("fora")}>Inválida</button></>;
}
function setup(list = units) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Harness() {
    const [active, setActive] = useState("a");
    invalidate.mockImplementation(async () => { setActive(localStorage.getItem(unitStorageKey("owner")) ?? "a"); });
    return <OwnerBusinessProvider userId="owner" activeBusinessId={active} units={list}><Panel key={active} /></OwnerBusinessProvider>;
  }
  render(<QueryClientProvider client={qc}><Harness /></QueryClientProvider>);
  return qc;
}
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
afterEach(cleanup);
describe("painel de múltiplas unidades", () => {
  it("dono de uma loja não vê seletor", async () => {
    setup([units[0]!]);
    await screen.findByText("Clientes a");
    expect(screen.queryByRole("combobox", { name: "Selecionar unidade" })).toBeNull();
  });
  it("troca contexto e dados, preserva cache isolado e limpa o formulário anterior", async () => {
    const qc = setup();
    await screen.findByText("Clientes a");
    expect(screen.getByRole("combobox", { name: "Selecionar unidade" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Valor da compra"), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: "Trocar" }));
    await screen.findByText("Clientes b");
    expect(screen.queryByText("Clientes a")).toBeNull();
    expect(screen.getByLabelText("Valor da compra")).toHaveValue("");
    expect(qc.getQueryData(["empresa", "clientes", "a"])).toBe("Clientes a");
    expect(qc.getQueryData(["empresa", "clientes", "b"])).toBe("Clientes b");
    expect(localStorage.getItem(unitStorageKey("owner"))).toBe("b");
    expect(invalidate).toHaveBeenCalledOnce();
  });
  it("não troca para uma loja sem vínculo", async () => {
    setup(); await screen.findByText("Clientes a");
    fireEvent.click(screen.getByRole("button", { name: "Inválida" }));
    expect(invalidate).not.toHaveBeenCalled();
    expect(screen.getByText("Clientes a")).toBeInTheDocument();
  });
  it("recupera a seleção anterior quando a troca falha", async () => {
    setup(); await screen.findByText("Clientes a");
    invalidate.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Trocar" }));
    await waitFor(() => expect(localStorage.getItem(unitStorageKey("owner"))).toBe("a"));
    expect(await screen.findByText("Clientes a")).toBeInTheDocument();
  });
});

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, prefs, select, getCurrentPosition } = vi.hoisted(() => ({
  rpc: vi.fn(), prefs: vi.fn(), select: vi.fn(), getCurrentPosition: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: prefs }) }) }),
  },
}));
vi.mock("@/components/CustomerWallet", () => ({ useCustomerWallet: () => ({ select }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a> }));
vi.mock("@/lib/push", () => ({ getPushState: vi.fn(), enablePush: vi.fn(), disablePush: vi.fn() }));

import { NearbyStoreBanner } from "@/components/NearbyStoreBanner";
import { NEARBY_DEVICE_KEY, cooldownKey } from "@/lib/proximity";

const here = { latitude: -14.7939, longitude: -39.046 };
const stores = [{ id: "loja-1", name: "Oggi Sorvetes", latitude: here.latitude + 0.001, longitude: here.longitude, radius_meters: 300, is_member: false }];

function renderBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><NearbyStoreBanner userId="u1" /></QueryClientProvider>);
}
function at(position: { latitude: number; longitude: number }, accuracy = 20) {
  getCurrentPosition.mockImplementation((ok: (p: unknown) => void) => ok({ coords: { ...position, accuracy } }));
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
  prefs.mockResolvedValue({ data: { nearby_stores: true }, error: null });
  rpc.mockImplementation((name: string) => Promise.resolve(name === "lojas_proximidade"
    ? { data: stores, error: null }
    : { data: { notified: true, title: "Você está pertinho!", body: "Ei! Você está pertinho da Oggi Sorvetes. Passa lá e conhece as vantagens do clube.", member: false, company_id: "loja-1" }, error: null }));
  at(here);
});
afterEach(cleanup);

describe("convite de loja por perto no Início", () => {
  it("não consulta a localização quando o aviso não foi ligado neste aparelho", async () => {
    renderBanner();
    await waitFor(() => expect(prefs).toHaveBeenCalled());
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("não consulta a localização quando a preferência está desligada", async () => {
    localStorage.setItem(NEARBY_DEVICE_KEY, "1");
    prefs.mockResolvedValue({ data: { nearby_stores: false }, error: null });
    renderBanner();
    await waitFor(() => expect(prefs).toHaveBeenCalled());
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it("mostra o convite e registra o aviso quando há loja dentro do raio", async () => {
    localStorage.setItem(NEARBY_DEVICE_KEY, "1");
    renderBanner();
    expect(await screen.findByText(/Você está pertinho da Oggi Sorvetes/)).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("avisar_loja_proxima", { _company_id: "loja-1" });
    expect(screen.getByRole("link", { name: "Conhecer a loja" })).toHaveAttribute("href", "/cliente/vitrine");
    expect(Object.keys(JSON.parse(localStorage.getItem(cooldownKey("u1")) ?? "{}"))).toEqual(["loja-1"]);
  });

  it("não avisa de novo a mesma loja em menos de 24 horas", async () => {
    localStorage.setItem(NEARBY_DEVICE_KEY, "1");
    localStorage.setItem(cooldownKey("u1"), JSON.stringify({ "loja-1": Date.now() - 60 * 60 * 1000 }));
    renderBanner();
    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalled());
    expect(rpc).not.toHaveBeenCalledWith("avisar_loja_proxima", expect.anything());
    expect(screen.queryByText(/pertinho/)).toBeNull();
  });

  it("fica em silêncio quando o cliente está longe ou o banco já avisou hoje", async () => {
    localStorage.setItem(NEARBY_DEVICE_KEY, "1");
    at({ latitude: here.latitude + 0.05, longitude: here.longitude });
    const far = renderBanner();
    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalled());
    expect(rpc).not.toHaveBeenCalledWith("avisar_loja_proxima", expect.anything());
    far.unmount();

    at(here);
    rpc.mockImplementation((name: string) => Promise.resolve(name === "lojas_proximidade"
      ? { data: stores, error: null } : { data: { notified: false, reason: "cooldown" }, error: null }));
    renderBanner();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("avisar_loja_proxima", { _company_id: "loja-1" }));
    await waitFor(() => expect(localStorage.getItem(cooldownKey("u1"))).not.toBeNull());
    expect(screen.queryByText(/pertinho/)).toBeNull();
  });
});

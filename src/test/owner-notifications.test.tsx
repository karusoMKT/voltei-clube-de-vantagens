import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { from, rpc, eq } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), eq: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => async () => ({ sent: 0 }) }));
vi.mock("@/lib/notifications.functions", () => ({ dispatchPush: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from, rpc, channel: () => ({ on: () => ({ subscribe: () => ({}) }) }), removeChannel: vi.fn() } }));
import { NotificationBell, notificationsQuery } from "@/components/NotificationBell";
const notice = { id: "notice-a", title: "Marcos Loja A", type: "member_milestone", body: "50 clientes", action_url: null, metadata: { company_id: "a" }, read_at: null, created_at: "2026-12-26" };
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: vi.fn(() => query), eq, order: vi.fn(() => query), limit: vi.fn(async () => ({ data: [notice], error: null })) };
  eq.mockReturnValue(query); from.mockReturnValue(query); rpc.mockResolvedValue({ error: null });
});
afterEach(cleanup);
describe("avisos da unidade ativa", () => {
  it("consulta a empresa escolhida e separa as chaves de cache", async () => {
    const qc = new QueryClient();
    await qc.fetchQuery(notificationsQuery("owner", "a"));
    expect(eq).toHaveBeenCalledWith("user_id", "owner");
    expect(eq).toHaveBeenCalledWith("company_id", "a");
    expect(notificationsQuery("owner", "a").queryKey).not.toEqual(notificationsQuery("owner", "b").queryKey);
    expect(notificationsQuery("customer").queryKey).toEqual(["notifications", "customer"]);
  });
  it("marcar todas só altera avisos da unidade exibida, nunca de outra loja", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(notificationsQuery("owner", "b").queryKey, [{ ...notice, id: "notice-b" }]);
    render(<QueryClientProvider client={qc}><NotificationBell userId="owner" audience="empresa" companyId="a" /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Notificações: 1 não lidas" }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar todas como lidas" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("marcar_notificacoes_lidas", { _id: "notice-a" }));
    expect(rpc).toHaveBeenCalledOnce();
    expect(qc.getQueryData(notificationsQuery("owner", "b").queryKey)).toEqual([{ ...notice, id: "notice-b" }]);
  });
});

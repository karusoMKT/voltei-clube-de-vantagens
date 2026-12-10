import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { review, from, signed, eq } = vi.hoisted(() => ({
  review: vi.fn(), from: vi.fn(), signed: vi.fn(), eq: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => review }));
vi.mock("@/lib/photo.functions", () => ({ reviewPhoto: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from, storage: { from: () => ({ createSignedUrl: signed }) },
} }));
import { PhotoReviews } from "@/components/PhotoReviews";

const row = { id: "photo-a", image_path: "company-a/customer/print.png", instagram_handle: "@cliente",
  created_at: "2026-12-10", profiles: { full_name: "Cliente da loja", instagram: "@cliente" }, url: "https://example.com/print.png" };

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(["empresa", "fotos", "company-b"], [{ ...row, id: "photo-b" }]);
  render(<QueryClientProvider client={qc}><PhotoReviews companyId="company-a" /></QueryClientProvider>);
  return qc;
}
beforeEach(() => {
  vi.clearAllMocks();
  let reads = 0;
  const query = { select: vi.fn(() => query), eq, order: vi.fn(async () => ({ data: reads++ === 0 ? [row] : [], error: null })) };
  eq.mockImplementation(() => query);
  from.mockReturnValue(query);
  signed.mockResolvedValue({ data: { signedUrl: row.url }, error: null });
});
afterEach(cleanup);

describe("fila compartilhada de fotos do dono e Caixa", () => {
  it("consulta somente fotos pendentes da empresa ativa e usa leitura privada", async () => {
    setup();
    await screen.findByText("Cliente da loja");
    expect(from).toHaveBeenCalledWith("photo_submissions");
    expect(eq).toHaveBeenCalledWith("company_id", "company-a");
    expect(eq).toHaveBeenCalledWith("status", "pendente");
    expect(signed).toHaveBeenCalledWith(row.image_path, 300);
  });
  it.each([["Aprovar", true, "Foto aprovada! Pontos adicionados."], ["Recusar", false, "Foto recusada."]] as const)(
    "%s reutiliza a decisão no servidor e remove apenas a foto da loja ativa", async (button, approve, message) => {
      review.mockResolvedValue({ ok: true, message });
      const qc = setup();
      fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${button}$`) }));
      await screen.findByText(message);
      expect(review).toHaveBeenCalledWith({ data: { submissionId: row.id, approve } });
      await waitFor(() => expect(screen.queryByText("Cliente da loja")).toBeNull());
      expect(qc.getQueryData(["empresa", "fotos", "company-b"])).toEqual([{ ...row, id: "photo-b" }]);
    },
  );
  it("não remove a foto quando o servidor recusa a decisão", async () => {
    review.mockResolvedValue({ ok: false, message: "Você não tem acesso a este print." });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: /^Aprovar$/ }));
    await screen.findByText("Você não tem acesso a este print.");
    expect(screen.queryByText("Cliente da loja")).not.toBeNull();
  });
});
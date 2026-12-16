import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getPushState, enablePush, success, error } = vi.hoisted(() => ({
  getPushState: vi.fn(), enablePush: vi.fn(), success: vi.fn(), error: vi.fn(),
}));
vi.mock("@/lib/push", () => ({ getPushState, enablePush }));
vi.mock("sonner", () => ({ toast: { success, error } }));

import { PushOptInBanner, PUSH_OPT_IN_DISMISS_KEY } from "@/components/PushOptInBanner";

const originalUserAgent = window.navigator.userAgent;
function setUserAgent(value: string) {
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, value });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  setUserAgent(originalUserAgent);
  getPushState.mockResolvedValue("off");
  enablePush.mockResolvedValue({ ok: true, message: "Notificações ativadas neste celular!" });
});
afterEach(() => {
  cleanup();
  setUserAgent(originalUserAgent);
});

describe("convite para ativar avisos", () => {
  it("não aparece nem consulta o aparelho quando o cliente não participa de lojas", async () => {
    render(<PushOptInBanner hasMembership={false} />);
    await waitFor(() => expect(screen.queryByText("Não perca prêmios e promoções")).toBeNull());
    expect(getPushState).not.toHaveBeenCalled();
  });

  it("não aparece quando este aparelho já tem avisos ativados", async () => {
    getPushState.mockResolvedValue("on");
    render(<PushOptInBanner hasMembership />);
    await waitFor(() => expect(getPushState).toHaveBeenCalled());
    expect(screen.queryByText("Não perca prêmios e promoções")).toBeNull();
  });

  it("aparece para quem participa de uma loja e ainda não tem avisos", async () => {
    render(<PushOptInBanner hasMembership />);
    expect(await screen.findByText("Não perca prêmios e promoções")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ativar avisos" })).toBeEnabled();
  });

  it("Agora não salva a dispensa e evita nova consulta durante os sete dias", async () => {
    const view = render(<PushOptInBanner hasMembership />);
    fireEvent.click(await screen.findByRole("button", { name: "Agora não" }));
    expect(screen.queryByText("Não perca prêmios e promoções")).toBeNull();
    expect(Number(localStorage.getItem(PUSH_OPT_IN_DISMISS_KEY))).toBeGreaterThan(0);

    getPushState.mockClear();
    view.unmount();
    render(<PushOptInBanner hasMembership />);
    await waitFor(() => expect(screen.queryByText("Não perca prêmios e promoções")).toBeNull());
    expect(getPushState).not.toHaveBeenCalled();
  });

  it("ativa pelo fluxo existente, confirma e oculta o card", async () => {
    render(<PushOptInBanner hasMembership />);
    fireEvent.click(await screen.findByRole("button", { name: "Ativar avisos" }));
    await waitFor(() => expect(enablePush).toHaveBeenCalledTimes(1));
    expect(success).toHaveBeenCalledWith("Avisos ativados!");
    expect(screen.queryByText("Não perca prêmios e promoções")).toBeNull();
  });

  it("mantém o card quando a ativação falha", async () => {
    enablePush.mockResolvedValue({ ok: false, message: "Permita as notificações no navegador." });
    render(<PushOptInBanner hasMembership />);
    fireEvent.click(await screen.findByRole("button", { name: "Ativar avisos" }));
    await waitFor(() => expect(error).toHaveBeenCalledWith("Permita as notificações no navegador."));
    expect(screen.getByText("Não perca prêmios e promoções")).toBeInTheDocument();
  });

  it("explica a instalação no iPhone sem pedir permissão fora do app instalado", async () => {
    setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1");
    render(<PushOptInBanner hasMembership />);
    expect(await screen.findByText("No iPhone, instale o Voltei na Tela de Início para receber avisos no celular.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ativar avisos" }));
    expect(screen.getByText("Adicionar à Tela de Início")).toBeInTheDocument();
    expect(enablePush).not.toHaveBeenCalled();
  });
});

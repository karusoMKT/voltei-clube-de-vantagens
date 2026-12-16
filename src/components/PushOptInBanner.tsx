import { useEffect, useState } from "react";
import { BellRing, Share, SquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isDismissed, isIosDevice } from "@/lib/install-banner";
import { isStandalone } from "@/lib/pwa-install";
import { enablePush, getPushState, type PushState } from "@/lib/push";

export const PUSH_OPT_IN_DISMISS_KEY = "voltei-push-opt-in-dismissed";

function shouldOfferPush(state: PushState | null, hasMembership: boolean, needsIosInstall: boolean) {
  if (!hasMembership || !state || state === "on" || state === "denied") return false;
  if (needsIosInstall) return state === "off" || state === "ios-install" || state === "unsupported";
  return state === "off";
}

export function PushOptInBanner({ hasMembership }: { hasMembership: boolean }) {
  const [push, setPush] = useState<PushState | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const iosWeb = isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints) && !isStandalone();
    setNeedsIosInstall(iosWeb);
    if (!hasMembership || isDismissed(localStorage.getItem(PUSH_OPT_IN_DISMISS_KEY))) {
      setDismissed(true);
      return () => { alive = false; };
    }
    setDismissed(false);
    getPushState()
      .then((state) => { if (alive) setPush(state); })
      .catch(() => { if (alive) setPush("unsupported"); });
    return () => { alive = false; };
  }, [hasMembership]);

  if (dismissed || !shouldOfferPush(push, hasMembership, needsIosInstall)) return null;

  const dismiss = () => {
    localStorage.setItem(PUSH_OPT_IN_DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  };

  const activate = async () => {
    if (needsIosInstall) {
      setShowIosHelp(true);
      return;
    }
    setBusy(true);
    try {
      const result = await enablePush();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setPush("on");
      toast.success("Avisos ativados!");
    } catch {
      toast.error("Não conseguimos ativar as notificações agora.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Ativar avisos do Voltei" className="rounded-2xl border border-primary/15 bg-secondary/70 p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream text-primary">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-extrabold leading-tight text-foreground">Não perca prêmios e promoções</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Ative os avisos para saber quando suas lojas lançarem novos prêmios, promoções ou quando chegar novidade na cidade.
          </p>
        </div>
      </div>

      {needsIosInstall && (
        <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-foreground">
          No iPhone, instale o Voltei na Tela de Início para receber avisos no celular.
        </p>
      )}

      {showIosHelp && (
        <ol className="mt-3 space-y-2 rounded-xl bg-card p-3 text-sm text-foreground">
          <li className="flex items-center gap-2"><Share aria-hidden className="h-4 w-4 shrink-0 text-primary" /><span>1. Toque em <b>Compartilhar</b> no Safari.</span></li>
          <li className="flex items-center gap-2"><SquarePlus aria-hidden className="h-4 w-4 shrink-0 text-primary" /><span>2. Escolha <b>Adicionar à Tela de Início</b>.</span></li>
        </ol>
      )}

      <div className="mt-3 flex gap-2">
        <Button type="button" onClick={activate} disabled={busy} className="min-h-12 flex-1 rounded-2xl font-bold">
          {busy ? "Ativando..." : "Ativar avisos"}
        </Button>
        <Button type="button" variant="ghost" onClick={dismiss} disabled={busy} className="min-h-12 rounded-2xl font-bold text-muted-foreground">
          Agora não
        </Button>
      </div>
    </section>
  );
}

import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { DISMISS_KEY, isDismissed, isIosDevice } from "@/lib/install-banner";
import { clearDeferredPrompt, getDeferredPrompt, isStandalone, subscribeInstall, wasInstalled } from "@/lib/pwa-install";

const DEFAULT_TITLE = "Instale o app Voltei no seu celular para acessar seus pontos mais rápido";

export function InstallPwaBanner({
  title = DEFAULT_TITLE,
  className = "",
}: {
  title?: string;
  className?: string;
}) {
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [iosOpen, setIosOpen] = useState(false);

  useEffect(() => {
    if (isStandalone() || isDismissed(localStorage.getItem(DISMISS_KEY))) return;
    if (isIosDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)) { setMode("ios"); return; }
    const sync = () => setMode(!wasInstalled() && getDeferredPrompt() ? "prompt" : "none");
    sync();
    return subscribeInstall(sync);
  }, []);

  if (mode === "none") return null;
  const dismiss = () => { localStorage.setItem(DISMISS_KEY, String(Date.now())); setMode("none"); setIosOpen(false); };
  const install = async () => {
    if (mode === "ios") { setIosOpen(true); return; }
    const p = getDeferredPrompt();
    if (!p) return;
    await p.prompt();
    const { outcome } = await p.userChoice;
    clearDeferredPrompt();
    if (outcome === "accepted") setMode("none");
  };

  return (
    <div className={className}>
      <section className="relative rounded-2xl border border-border bg-card p-4 pr-12 shadow-sm" aria-label="Instalar o app Voltei">
        <Button type="button" variant="ghost" size="icon" onClick={dismiss} aria-label="Fechar" className="absolute right-1 top-1 h-12 w-12 rounded-2xl text-muted-foreground">
          <X className="h-5 w-5" />
        </Button>
        <p className="font-bold text-foreground">{title}</p>
        <div className="mt-3 flex gap-2">
          <Button type="button" onClick={install} className="min-h-12 flex-1 rounded-2xl font-bold"><Download />Instalar App</Button>
          <Button type="button" variant="outline" onClick={dismiss} className="min-h-12 rounded-2xl font-bold">Agora não</Button>
        </div>
      </section>
      <Drawer open={iosOpen} onOpenChange={setIosOpen}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-xl font-extrabold">Instalar o Voltei no iPhone</DrawerTitle>
            <DrawerDescription>Leva só alguns segundos, pelo Safari.</DrawerDescription>
          </DrawerHeader>
          <ol className="space-y-3 px-4">
            <li className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-foreground">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card"><Share className="h-5 w-5 text-primary" /></span>
              <span>1. Toque no ícone <b>Compartilhar</b> na barra do Safari.</span>
            </li>
            <li className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-foreground">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card"><SquarePlus className="h-5 w-5 text-primary" /></span>
              <span>2. Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</span>
            </li>
          </ol>
          <DrawerFooter>
            <Button type="button" onClick={() => setIosOpen(false)} className="min-h-12 rounded-2xl font-bold">Entendi</Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

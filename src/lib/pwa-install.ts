// Captura o beforeinstallprompt o mais cedo possível, mesmo antes do botão montar.
export type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: PromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as PromptEvent; notify(); });
  window.addEventListener("appinstalled", () => { deferred = null; installed = true; notify(); });
}

export const getDeferredPrompt = () => deferred;
export const wasInstalled = () => installed;
export const clearDeferredPrompt = () => { deferred = null; notify(); };
export function subscribeInstall(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

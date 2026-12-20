import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { prefsQuery } from "@/components/NotificationSettings";
import { useCustomerWallet } from "@/components/CustomerWallet";
import { wantsNearby } from "@/lib/notifications";
import {
  CHECK_INTERVAL_MS, MAX_ACCURACY_METERS, NEARBY_DEVICE_KEY, cooldownKey, currentPosition,
  nextStoreToNotify, parseCooldowns, readProximityResult, type NearbyStore,
} from "@/lib/proximity";

const nearbyStoresQuery = (userId: string) => queryOptions({
  queryKey: ["cliente", "lojas-proximidade", userId],
  staleTime: 10 * 60 * 1000,
  queryFn: async (): Promise<NearbyStore[]> => {
    const { data, error } = await supabase.rpc("lojas_proximidade");
    if (error) throw new Error("Não conseguimos carregar as lojas por perto.");
    return data ?? [];
  },
});

type Notice = { title: string; body: string; member: boolean; companyId: string };

/**
 * Com o app aberto e o aviso ligado neste aparelho, confere a localização e mostra
 * um convite quando há uma loja do clube por perto. A posição não sai do aparelho.
 */
export function NearbyStoreBanner({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const wallet = useCustomerWallet();
  const [device, setDevice] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const lastCheck = useRef(0);
  const running = useRef(false);
  const { data: prefs } = useQuery(prefsQuery(userId));
  const enabled = device && wantsNearby(prefs);
  const { data: stores } = useQuery({ ...nearbyStoresQuery(userId), enabled });

  useEffect(() => { setDevice(localStorage.getItem(NEARBY_DEVICE_KEY) === "1"); }, []);

  useEffect(() => {
    if (!enabled || !stores || stores.length === 0) return;
    let alive = true;
    const check = async () => {
      const startedAt = Date.now();
      if (running.current || document.visibilityState !== "visible" || startedAt - lastCheck.current < CHECK_INTERVAL_MS) return;
      running.current = true;
      lastCheck.current = startedAt;
      try {
        const position = await currentPosition();
        if (position.accuracy > MAX_ACCURACY_METERS) return;
        const key = cooldownKey(userId);
        const cooldowns = parseCooldowns(localStorage.getItem(key));
        const store = nextStoreToNotify(position, stores, cooldowns);
        if (!store) return;
        const { data, error } = await supabase.rpc("avisar_loja_proxima", { _company_id: store.id });
        if (error) return;
        const result = readProximityResult(data);
        if (!result.notified && result.reason !== "cooldown") return;
        localStorage.setItem(key, JSON.stringify({ ...cooldowns, [store.id]: Date.now() }));
        if (result.notified && alive) {
          setNotice({ title: result.title, body: result.body, member: result.member, companyId: result.companyId });
          void qc.invalidateQueries({ queryKey: ["notifications", userId] });
        }
      } catch { /* sem localização agora: tenta de novo na próxima abertura */ }
      finally { running.current = false; }
    };
    void check();
    const onVisible = () => { void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; document.removeEventListener("visibilitychange", onVisible); };
  }, [enabled, stores, userId, qc]);

  if (!notice) return null;
  return (
    <section aria-label="Loja do clube por perto" className="rounded-2xl border border-accent/40 bg-cream p-4">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-card text-primary">
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-extrabold leading-tight text-foreground">{notice.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-foreground">{notice.body}</p>
        </div>
        <Button type="button" variant="ghost" aria-label="Fechar aviso" onClick={() => setNotice(null)}
          className="h-12 w-12 shrink-0 rounded-2xl p-0 text-muted-foreground">
          <X className="h-5 w-5" />
        </Button>
      </div>
      {notice.member ? (
        <Button type="button" className="mt-3 min-h-12 w-full rounded-2xl font-bold"
          onClick={() => { wallet.select(notice.companyId); setNotice(null); }}>
          Ver meus pontos nessa loja
        </Button>
      ) : (
        <Button asChild className="mt-3 min-h-12 w-full rounded-2xl font-bold">
          <Link to="/cliente/vitrine">Conhecer a loja</Link>
        </Button>
      )}
    </section>
  );
}

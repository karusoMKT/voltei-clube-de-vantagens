import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Search, Tag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/CompanyLogo";
import { CityPreference } from "@/components/CityPreference";
import { useCustomerWallet } from "@/components/CustomerWallet";
import { QueroButton } from "@/components/PromoClaim";
import { usePromos } from "@/components/TodayPromos";
import { discoverStores, joinStore } from "@/lib/multi-store.functions";
import { mapsLink } from "@/lib/multi-store";
import { storesInCity } from "@/lib/cities";
import { promoBadge } from "@/lib/promotions";

export const Route = createFileRoute("/cliente/vitrine")({
  head: () => ({
    meta: [
      { title: "Vitrine · Voltei" },
      { name: "description", content: "Clubes e promoções das lojas da sua cidade." },
      { property: "og:title", content: "Vitrine · Voltei" },
      { property: "og:description", content: "Clubes e promoções das lojas da sua cidade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Vitrine,
});

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Vitrine() {
  const getStores = useServerFn(discoverStores);
  const join = useServerFn(joinStore);
  const qc = useQueryClient();
  const wallet = useCustomerWallet();
  const [q, setQ] = useState("");
  const stores = useQuery({ queryKey: ["cliente", "parceiras"], queryFn: () => getStores() });
  const promos = usePromos();
  const joinM = useMutation({ mutationFn: (companyId: string) => join({ data: { companyId } }),
    onSuccess: async (_, id) => { await qc.invalidateQueries({ queryKey: ["cliente"] }); wallet.select(id); toast.success("Você entrou no clube!"); },
    onError: (e) => toast.error(e.message) });

  const city = wallet.data?.profile.city ?? null;
  const userId = wallet.data?.profile.id;
  const joined = new Set((wallet.data?.memberships ?? []).map((m) => m.companyId));
  const list = storesInCity(stores.data ?? [], city).filter((s) => !q.trim() || norm(s.name).includes(norm(q.trim())));

  return (
    <div className="space-y-4 px-5 pt-6">
      <div>
        <h1 className="text-3xl font-extrabold text-foreground">Vitrine</h1>
        <p className="text-muted-foreground">Clubes {city ? `de ${city}` : "da região"}</p>
      </div>
      <label className="flex h-14 items-center gap-2 rounded-2xl border border-border bg-card px-4 focus-within:border-primary">
        <Search className="h-5 w-5 text-muted-foreground" />
        <input aria-label="Buscar loja" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar loja" className="w-full bg-transparent outline-hidden placeholder:text-muted-foreground/70" />
      </label>
      {userId && <CityPreference key={city ?? ""} compact userId={userId} city={city} />}

      {stores.isPending ? <p className="text-muted-foreground">Carregando lojas…</p>
        : stores.error ? <div role="alert"><p>Não conseguimos carregar as lojas.</p><Button variant="outline" onClick={() => stores.refetch()}>Tentar novamente</Button></div>
        : !list.length ? <p className="text-muted-foreground">Nenhuma loja encontrada{city ? ` em ${city}` : ""}.</p>
        : <ul className="space-y-3">{list.map((s) => {
          const storePromos = (promos.data ?? []).filter((p) => p.company_id === s.id);
          const href = mapsLink(s.address, s.city);
          const label = [s.address, [s.city, s.state].filter(Boolean).join("/")].filter(Boolean).join(" · ");
          return (
            <li key={s.id} className="space-y-3 rounded-3xl border border-border bg-card p-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                <CompanyLogo name={s.name} url={s.logo_url} large />
                <div className="min-w-0">
                  <h2 className="break-words font-extrabold">{s.name}</h2>
                  {label && href && <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><MapPin className="h-4 w-4 shrink-0" /><span className="truncate">{label}</span></a>}
                  {joined.has(s.id) && <p className="text-xs font-bold text-primary">Você participa</p>}
                </div>
              </div>
              {storePromos.map((p) => (
                <div key={p.id} className="space-y-2 rounded-2xl bg-cream p-3">
                  <p className="flex items-center gap-2 text-sm font-bold"><Tag className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 break-words">{p.title} · {promoBadge(p)}</span></p>
                  {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                  <QueroButton promo={p} />
                </div>
              ))}
              {!joined.has(s.id) && !storePromos.length && (
                <Button variant="outline" size="lg" className="w-full rounded-2xl" disabled={joinM.isPending} onClick={() => joinM.mutate(s.id)}>
                  <Plus />{joinM.isPending && joinM.variables === s.id ? "Participando…" : "Participar"}
                </Button>
              )}
            </li>
          );
        })}</ul>}
    </div>
  );
}

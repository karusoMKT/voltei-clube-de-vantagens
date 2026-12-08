import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { storefrontPromotions } from "@/lib/promotions.functions";
import { useCustomerWallet } from "./CustomerWallet";
import { PromoBadge, QueroButton, type StorePromo } from "./PromoClaim";

export function usePromos() {
  const get = useServerFn(storefrontPromotions);
  return useQuery({ queryKey: ["cliente", "promocoes"], queryFn: () => get() as Promise<StorePromo[]>, staleTime: 60_000 });
}

/** "Promoções de hoje": promoções ativas das lojas em que o cliente já participa. */
export function TodayPromos() {
  const { data } = usePromos();
  const wallet = useCustomerWallet();
  const mine = new Set((wallet.data?.memberships ?? []).map((m) => m.companyId));
  const list = (data ?? []).filter((p) => mine.has(p.company_id));
  if (!list.length) return null;
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-foreground">Promoções de hoje</h2>
        <Link to="/cliente/vitrine" className="text-sm font-extrabold text-primary">Ver vitrine</Link>
      </div>
      <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2">
        {list.map((p) => (
          <li key={p.id} className="w-[78%] shrink-0 snap-start rounded-3xl border border-border bg-card p-5">
            <PromoBadge promo={p} />
            <h3 className="mt-3 break-words text-lg font-extrabold">{p.title}</h3>
            <p className="mb-4 text-sm text-muted-foreground">{p.company_name} · até {new Date(p.ends_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
            <QueroButton promo={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

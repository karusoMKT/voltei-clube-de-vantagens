import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Users, UserPlus, Sparkles, Gift, MessageCircle } from "lucide-react";
import { PlanLock } from "@/components/PlanLock";
import { Button } from "@/components/ui/button";
import { Empty, Loading } from "@/components/Empty";
import { getClubMetrics, getCompanySummary } from "@/lib/company-panels.functions";
import { SUMMARY_PERIODS, whatsappReturn, type SummaryPeriod } from "@/lib/company-panels";
import { useState } from "react";
import { PremiumSummary } from "@/components/PremiumSummary";
import { Lock } from "lucide-react";

export const Route = createFileRoute("/empresa/resumo")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Resumo · Voltei" },
      { name: "description", content: "Acompanhe o clube da loja neste mês e reencontre clientes no WhatsApp." },
      { property: "og:title", content: "Resumo · Voltei" },
      { property: "og:description", content: "Acompanhe o clube da loja neste mês e reencontre clientes no WhatsApp." },
    ],
  }),
  component: Resumo,
});

function Resumo() {
  const { companyId } = Route.useRouteContext();
  const fetchSummary = useServerFn(getCompanySummary);
  const { data, isPending, error } = useQuery({ queryKey: ["empresa", "resumo", companyId], queryFn: () => fetchSummary({ data: { companyId } }), refetchInterval: 60000 });
  if (isPending) return <Loading />;
  if (error || !data) return <div role="alert" className="px-5 pt-6">{error?.message ?? "Não conseguimos carregar o resumo."}</div>;
  const month = new Date(`${data.month}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  const header = <div><h1 className="text-3xl font-extrabold">Resumo</h1><p className="mt-1 capitalize text-muted-foreground">{month}</p></div>;
  if (data.premium) return <div className="space-y-4 px-5 pt-6">
    {header}
    <ClubMetrics companyId={companyId} />
    <PremiumSummary companyId={companyId} companyName={data.companyName} />
  </div>;
  return <div className="space-y-6 px-5 pt-6">
    {header}
    <ClubMetrics companyId={companyId} />
    <section aria-label="Prévia Premium" className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground">
      <div aria-hidden className="select-none blur-sm"><p className="text-sm font-bold">O Voltei trouxe para você</p><p className="text-5xl font-extrabold">R$ 1.280</p><p className="text-sm">em vendas de clientes recuperados</p></div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-primary/70 p-4 text-center">
        <Lock className="h-6 w-6" /><p className="font-extrabold">Veja quanto o Voltei traz de volta para sua loja</p>
        <p className="text-sm opacity-90">Vendas recuperadas, ranking de clientes e chamada de sumidos no plano Premium (R$ 147/mês). Fale com o Voltei para fazer o upgrade.</p>
      </div>
    </section>
    {!data.premium ? <PlanLock title="Clientes sumidos e top clientes" plan="Premium" /> : <>
    <section className="space-y-3"><h2 className="text-xl font-extrabold">Top clientes</h2>
      {!data.top.length ? <Empty>Ainda sem clientes.</Empty> : <ol className="space-y-2">{data.top.map((c, i) => <li key={c.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4"><span className="font-bold">{i + 1}. {c.name ?? "Cliente"}</span><span className="font-extrabold text-primary">{c.balance.toLocaleString("pt-BR")} pts</span></li>)}</ol>}
    </section>
    <section className="space-y-3"><h2 className="text-xl font-extrabold">{data.inactive.length} {data.inactive.length === 1 ? "cliente sumiu" : "clientes sumiram"}</h2>
      <p className="text-sm text-muted-foreground">Sem comprar há mais de 30 dias.</p>
      {!data.inactive.length ? <Empty>Nenhum cliente sumido por aqui.</Empty> : <ul className="space-y-3">{data.inactive.map((customer) => {
        const name = customer.name ?? "Cliente";
        const link = whatsappReturn(name, data.companyName, customer.balance, customer.phone);
        return <li key={customer.id} className="rounded-3xl border border-border bg-card p-4"><h3 className="break-words font-extrabold">{name}</h3><p className="mt-1 text-sm text-muted-foreground">{customer.lastPurchase ? `Última compra: ${new Date(customer.lastPurchase).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Ainda não comprou"}</p><p className="mt-1 text-sm font-bold text-primary">{customer.balance.toLocaleString("pt-BR")} pontos esperando</p>
          {link ? <Button asChild variant="secondary" size="xl" className="mt-3 rounded-2xl"><a href={link} target="_blank" rel="noopener noreferrer"><MessageCircle />Chamar no WhatsApp</a></Button> : <Button variant="secondary" size="xl" className="mt-3 rounded-2xl" disabled><MessageCircle />WhatsApp não informado</Button>}
        </li>;
      })}</ul>}
    </section></>}
  </div>;
}

function ClubMetrics({ companyId }: { companyId: string }) {
  const [period, setPeriod] = useState<SummaryPeriod>("mes");
  const fetchMetrics = useServerFn(getClubMetrics);
  const { data, isPending, error } = useQuery({ queryKey: ["empresa", "metricas", companyId, period], queryFn: () => fetchMetrics({ data: { companyId, period } }), refetchInterval: 60000 });
  const fmt = (v: number) => v.toLocaleString("pt-BR");
  const cards = data ? [
    { label: "Clientes no clube", value: fmt(data.customers), hint: "total de membros", icon: Users },
    { label: "Novos clientes", value: fmt(data.newCustomers), hint: "entraram no período", icon: UserPlus },
    { label: "Pontos distribuídos", value: fmt(data.pointsGiven), hint: "creditados no período", icon: Sparkles },
    { label: "Pontos resgatados", value: fmt(data.pointsRedeemed), hint: `${fmt(data.redemptions)} ${data.redemptions === 1 ? "prêmio resgatado" : "prêmios resgatados"}`, icon: Gift },
  ] : [];
  return <section aria-label="Métricas do clube" className="space-y-3">
    <div role="group" aria-label="Período" className="grid grid-cols-4 gap-1 rounded-2xl bg-secondary p-1">
      {SUMMARY_PERIODS.map((p) => <button key={p.value} type="button" aria-pressed={period === p.value} onClick={() => setPeriod(p.value)} className={`min-h-11 rounded-xl px-1 text-sm font-extrabold transition-colors ${period === p.value ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>{p.label}</button>)}
    </div>
    {isPending ? <Loading /> : error || !data ? <div role="alert">{error?.message ?? "Não conseguimos carregar as métricas."}</div> :
      <div className="grid grid-cols-2 gap-3">{cards.map(({ label, value, hint, icon: Icon }) => <div key={label} className="rounded-3xl border border-border bg-card p-4"><Icon className="mb-2 h-5 w-5 text-primary" /><p className="break-all text-3xl font-extrabold text-primary">{value}</p><p className="mt-1 text-sm font-bold">{label}</p><p className="text-xs text-muted-foreground">{hint}</p></div>)}</div>}
  </section>;
}

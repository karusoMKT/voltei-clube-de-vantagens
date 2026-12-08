import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Empty, Loading } from "@/components/Empty";
import { awardCustomer, getCompanyRewards, getPremiumSummary, logReactivation } from "@/lib/company-panels.functions";
import { whatsappReturn } from "@/lib/company-panels";
import { INACTIVE_OPTIONS, RECOVERY_WINDOW_DAYS, returnMultiple } from "@/lib/premium-summary";

const brl0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v % 1 ? 2 : 0 });

export function PremiumSummary({ companyId, companyName }: { companyId: string; companyName: string }) {
  const [days, setDays] = useState<15 | 30 | 60>(30);
  const [showInactive, setShowInactive] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [award, setAward] = useState<{ id: string; name: string } | null>(null);
  const fetchSummary = useServerFn(getPremiumSummary);
  const log = useServerFn(logReactivation);
  const qc = useQueryClient();
  const { data, isPending, error } = useQuery({ queryKey: ["empresa", "resumo-premium", companyId, days], queryFn: () => fetchSummary({ data: { companyId, days } }), refetchInterval: 60000 });
  if (isPending) return <Loading />;
  if (error || !data) return <div role="alert">{error?.message ?? "Não conseguimos carregar o resumo."}</div>;
  const mult = returnMultiple(data.recoveredSales, data.monthlyFee);

  const chamar = (customerId: string, link: string) => {
    window.open(link, "_blank", "noopener,noreferrer");
    void log({ data: { companyId, customerId } }).then((r) => { if (!r.ok) toast.error(r.message); void qc.invalidateQueries({ queryKey: ["empresa", "resumo-premium", companyId] }); });
  };

  return <div className="space-y-4">
    <section className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-lg shadow-primary/25">
      <p className="text-sm font-bold opacity-90">O Voltei trouxe para você</p>
      <p className="mt-1 break-words text-5xl font-extrabold">{brl0(data.recoveredSales)}</p>
      <p className="mt-1 text-sm font-semibold opacity-90">em vendas de clientes recuperados</p>
      <p className="mt-4 rounded-2xl bg-primary-foreground/15 px-4 py-2 text-sm font-extrabold">Você pagou {brl0(data.monthlyFee)} · retorno de {mult.toLocaleString("pt-BR")}x</p>
      <button type="button" onClick={() => setHowOpen(true)} className="mt-3 text-sm font-bold underline underline-offset-2">Como calculamos</button>
    </section>

    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-3xl border border-border bg-card p-4"><p className="text-3xl font-extrabold">{data.returnedCustomers}</p><p className="text-sm text-muted-foreground">clientes voltaram</p></div>
      <div className="rounded-3xl border border-border bg-card p-4"><p className="text-3xl font-extrabold">{data.redemptions}</p><p className="text-sm text-muted-foreground">prêmios resgatados</p></div>
    </div>

    <section className="space-y-3 rounded-3xl border border-border bg-card p-4">
      <h2 className="text-lg font-extrabold">Quem mais compra</h2>
      {!data.ranking.length ? <p className="text-sm text-muted-foreground">Ainda sem compras neste mês.</p> :
        <ol className="space-y-3">{data.ranking.map((c, i) => (
          <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-extrabold text-primary">{i + 1}</span>
            <div className="min-w-0"><p className="truncate font-extrabold">{c.name ?? "Cliente"}</p><p className="text-xs text-muted-foreground">{brl0(c.spent)} no mês</p></div>
            <Button size="lg" className="rounded-2xl" onClick={() => setAward({ id: c.id, name: c.name ?? "Cliente" })}>Premiar</Button>
          </li>))}</ol>}
    </section>

    <section className="space-y-3 rounded-3xl border border-border bg-card p-4">
      <h2 className="text-lg font-extrabold">{data.inactive.length} {data.inactive.length === 1 ? "cliente sumiu" : "clientes sumiram"}</h2>
      <p className="text-sm text-muted-foreground">Há mais de {data.inactiveDays} dias sem comprar.</p>
      <div role="group" aria-label="Prazo" className="grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1">
        {INACTIVE_OPTIONS.map((d) => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
          className={`min-h-10 rounded-xl text-sm font-extrabold ${days === d ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>{d} dias</button>)}
      </div>
      {data.inactive.length > 0 && <Button variant="hero" size="xl" onClick={() => setShowInactive((v) => !v)}><MessageCircle />{showInactive ? "Esconder lista" : "Chamar de volta no WhatsApp"}</Button>}
      {showInactive && <ul className="space-y-2">{data.inactive.map((c) => {
        const name = c.name ?? "Cliente";
        const link = whatsappReturn(name, companyName, c.balance, c.phone);
        return <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-background p-3">
          <div className="min-w-0"><p className="truncate font-extrabold">{name}</p>
            <p className="text-xs text-muted-foreground">{c.lastPurchase ? `Última compra ${new Date(c.lastPurchase).toLocaleDateString("pt-BR")}` : "Ainda não comprou"}{c.lastContact ? ` · chamado em ${new Date(c.lastContact).toLocaleDateString("pt-BR")}` : ""}</p></div>
          {link ? <Button size="lg" variant="secondary" className="rounded-2xl" onClick={() => chamar(c.id, link)}><MessageCircle />Chamar</Button>
            : <span className="text-xs text-muted-foreground">Sem WhatsApp</span>}
        </li>;
      })}</ul>}
    </section>

    <Dialog open={howOpen} onOpenChange={setHowOpen}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogTitle className="text-xl font-extrabold">Como calculamos</DialogTitle>
        <DialogDescription asChild><div className="space-y-2 text-sm text-foreground">
          <p>Contamos uma venda como recuperada só quando as três coisas acontecem:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>O cliente estava há {data.inactiveDays} dias ou mais sem comprar.</li>
            <li>Você chamou ele de volta pelo WhatsApp aqui no Voltei, ou ele pegou uma promoção da loja.</li>
            <li>Ele fez uma compra lançada no caixa em até {RECOVERY_WINDOW_DAYS} dias depois disso.</li>
          </ol>
          <p>Entra só a primeira compra depois de cada chamada, e cada compra conta uma vez. O retorno é o total do mês dividido pela sua mensalidade.</p>
        </div></DialogDescription>
      </DialogContent>
    </Dialog>
    {award && <AwardDialog companyId={companyId} customer={award} onClose={() => setAward(null)} />}
  </div>;
}

function AwardDialog({ companyId, customer, onClose }: { companyId: string; customer: { id: string; name: string }; onClose: () => void }) {
  const [kind, setKind] = useState<"points" | "reward">("points");
  const [points, setPoints] = useState("50");
  const [rewardId, setRewardId] = useState("");
  const fetchRewards = useServerFn(getCompanyRewards);
  const send = useServerFn(awardCustomer);
  const qc = useQueryClient();
  const rewards = useQuery({ queryKey: ["empresa", "premios", companyId], queryFn: () => fetchRewards({ data: { companyId } }) });
  const active = (rewards.data?.rewards ?? []).filter((r) => r.active);
  const m = useMutation({
    mutationFn: () => send({ data: { companyId, customerId: customer.id, award: kind === "points" ? { kind, points: Number(points) } : { kind, rewardId } } }),
    onSuccess: (r) => { if (!r.ok) { toast.error(r.message); return; } toast.success(r.message); void qc.invalidateQueries({ queryKey: ["empresa"] }); onClose(); },
    onError: (e) => toast.error(e.message.includes("rewardId") ? "Escolha um prêmio." : e.message),
  });
  return <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
    <DialogContent className="max-w-sm space-y-3 rounded-3xl">
      <DialogTitle className="text-xl font-extrabold">Premiar {customer.name}</DialogTitle>
      <DialogDescription>Fica registrado no histórico do cliente.</DialogDescription>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
        {(["points", "reward"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
          className={`min-h-11 rounded-xl text-sm font-extrabold ${kind === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>{k === "points" ? "Pontos bônus" : "Prêmio da loja"}</button>)}
      </div>
      {kind === "points"
        ? <label className="block"><span className="mb-1.5 block text-sm font-bold">Quantos pontos?</span><input inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/\D/g, ""))} className="h-14 w-full rounded-2xl border border-border bg-card px-4 text-lg outline-hidden focus:border-primary" /></label>
        : active.length ? <ul className="max-h-60 space-y-2 overflow-y-auto">{active.map((r) => <li key={r.id}><button type="button" aria-pressed={rewardId === r.id} onClick={() => setRewardId(r.id)}
            className={`flex min-h-12 w-full items-center justify-between rounded-2xl border px-4 text-left font-bold ${rewardId === r.id ? "border-primary bg-secondary text-primary" : "border-border bg-card"}`}><span className="min-w-0 break-words">{r.name}</span><span className="shrink-0 text-sm">{r.cost_points} pts</span></button></li>)}</ul>
        : <Empty>Nenhum prêmio ativo na loja.</Empty>}
      <Button variant="hero" size="xl" disabled={m.isPending || (kind === "reward" && !rewardId)} onClick={() => m.mutate()}>{m.isPending ? "Enviando…" : "Premiar"}</Button>
    </DialogContent>
  </Dialog>;
}

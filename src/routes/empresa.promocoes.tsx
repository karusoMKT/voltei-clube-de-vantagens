import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, Loading } from "@/components/Empty";
import { PlanLock } from "@/components/PlanLock";
import { PromoBadge } from "@/components/PromoClaim";
import { createPromotion, endPromotion, listCompanyPromotions, publishPromotion } from "@/lib/promotions.functions";
import { PROMO_KINDS, PROMO_LIMIT, countsTowardLimit, fmtValidade, promoStatus, promotionSchema, statusLabel, toLocalInput, type PromoKind } from "@/lib/promotions";

export const Route = createFileRoute("/empresa/promocoes")({
  head: () => ({
    meta: [
      { title: "Promoções · Voltei" },
      { name: "description", content: "Crie promoções que aparecem na vitrine do Voltei." },
      { property: "og:title", content: "Promoções · Voltei" },
      { property: "og:description", content: "Crie promoções que aparecem na vitrine do Voltei." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Promocoes,
});

const inputCls = "h-14 w-full rounded-2xl border border-border bg-card px-4 text-foreground outline-hidden placeholder:text-muted-foreground/60 focus:border-primary focus:ring-4 focus:ring-primary/15";
const label = "mb-1.5 block text-sm font-extrabold text-foreground";

const blank = () => ({
  title: "", kind: "pontos_dobro" as PromoKind, discountType: "percent" as "percent" | "reais", discountValue: "", gift: "",
  buyQty: "2", payQty: "1", description: "", startsAt: toLocalInput(new Date()),
  endsAt: toLocalInput(new Date(new Date().setHours(22, 0, 0, 0) > Date.now() ? new Date().setHours(22, 0, 0, 0) : Date.now() + 86400000)),
  maxUses: "", perCustomerLimit: "1",
});

function Promocoes() {
  const { companyId, plan } = Route.useRouteContext();
  const qc = useQueryClient();
  const list = useServerFn(listCompanyPromotions);
  const create = useServerFn(createPromotion);
  const publish = useServerFn(publishPromotion);
  const end = useServerFn(endPromotion);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<string | null>(null);
  const key = ["empresa", "promocoes", companyId];
  const q = useQuery({ queryKey: key, queryFn: () => list({ data: { companyId } }), enabled: plan === "premium" });
  const done = (r: { ok: boolean; message: string }) => { if (!r.ok) throw new Error(r.message); toast.success(r.message); void qc.invalidateQueries({ queryKey: ["empresa"] }); };
  const save = useMutation({
    mutationFn: async (publishNow: boolean) => {
      const parsed = promotionSchema.safeParse({ ...f, publish: publishNow });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Confira os campos.");
      return create({ data: { companyId, promo: { ...f, publish: publishNow } } });
    },
    onSuccess: (r) => { try { done(r); setCreating(false); setF(blank()); setErr(null); } catch (e) { setErr((e as Error).message); toast.error((e as Error).message); } },
    onError: (e) => { setErr(e.message); toast.error(e.message); },
  });
  const act = useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "publish" | "end" }): Promise<{ ok: boolean; message: string }> => kind === "publish" ? publish({ data: { id } }) : end({ data: { id } }),
    onSuccess: (r) => { try { done(r); } catch (e) { toast.error((e as Error).message); } },
    onError: (e) => toast.error(e.message),
  });

  if (plan !== "premium") return <div className="space-y-4 px-5 pt-6"><h1 className="text-3xl font-extrabold">Promoções</h1><PlanLock title="Promoções na vitrine" plan="Premium" /></div>;
  if (q.isPending) return <Loading />;
  const rows = (q.data ?? []).map((p) => ({ ...p, st: promoStatus(p) }));
  const activeCount = rows.filter((p) => countsTowardLimit(p.st)).length;
  const full = activeCount >= PROMO_LIMIT;
  const set = (k: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr(null); };
  const previewPromo = { kind: f.kind, discount_type: f.discountType, discount_value: Number(f.discountValue.replace(",", ".")) || 0, gift: f.gift, buy_qty: Number(f.buyQty) || null, pay_qty: Number(f.payQty) || null };

  return (
    <div className="space-y-5 px-5 pt-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-foreground">{creating ? "Nova promoção" : "Promoções"}</h1>
        <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">Premium · {activeCount} de {PROMO_LIMIT} promoções ativas</span>
      </div>

      {creating ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(true); }}>
          <label className="block"><span className={label}>Título</span><input className={inputCls} value={f.title} onChange={set("title")} placeholder="Hoje tudo vale 2x" maxLength={60} /></label>
          <fieldset><legend className={label}>Tipo</legend>
            <div className="flex flex-wrap gap-2">{PROMO_KINDS.map((k) => (
              <button key={k.value} type="button" aria-pressed={f.kind === k.value} onClick={() => setF({ ...f, kind: k.value })}
                className={`min-h-11 rounded-full border px-4 text-sm font-extrabold ${f.kind === k.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}>{k.label}</button>))}
            </div>
          </fieldset>
          {f.kind === "desconto" && <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
            <select aria-label="Tipo de desconto" className={`${inputCls} w-24`} value={f.discountType} onChange={(e) => setF({ ...f, discountType: e.target.value as "percent" | "reais" })}><option value="percent">%</option><option value="reais">R$</option></select>
            <input aria-label="Valor do desconto" className={inputCls} inputMode="decimal" value={f.discountValue} onChange={set("discountValue")} placeholder={f.discountType === "percent" ? "30" : "10,00"} />
          </div>}
          {f.kind === "brinde" && <label className="block"><span className={label}>Qual brinde?</span><input className={inputCls} value={f.gift} onChange={set("gift")} placeholder="Uma casquinha" maxLength={80} /></label>}
          {f.kind === "leve_pague" && <div className="grid grid-cols-2 gap-3">
            <label><span className={label}>Leve</span><input className={inputCls} inputMode="numeric" value={f.buyQty} onChange={set("buyQty")} /></label>
            <label><span className={label}>Pague</span><input className={inputCls} inputMode="numeric" value={f.payQty} onChange={set("payQty")} /></label>
          </div>}
          <div className="grid grid-cols-2 gap-3">
            <label><span className={label}>Começa em</span><input type="datetime-local" className={`${inputCls} px-2 text-sm`} value={f.startsAt} onChange={set("startsAt")} /></label>
            <label><span className={label}>Válida até</span><input type="datetime-local" className={`${inputCls} px-2 text-sm`} value={f.endsAt} onChange={set("endsAt")} /></label>
            <label><span className={label}>Limite de usos</span><input className={inputCls} inputMode="numeric" value={f.maxUses} onChange={set("maxUses")} placeholder="Sem limite" /></label>
            <label><span className={label}>Limite por cliente</span><input className={inputCls} inputMode="numeric" value={f.perCustomerLimit} onChange={set("perCustomerLimit")} /></label>
          </div>
          <label className="block"><span className={label}>Como funciona</span>
            <textarea className={`${inputCls} h-24 py-3`} value={f.description} onChange={set("description")} maxLength={300} placeholder="Todas as compras de hoje valem pontos em dobro." /></label>
          <div aria-label="Prévia" className="rounded-3xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-bold text-muted-foreground">Assim o cliente vê na vitrine</p>
            <PromoBadge promo={previewPromo} />
            <p className="mt-2 break-words text-lg font-extrabold">{f.title || "Título da promoção"}</p>
            {f.description && <p className="text-sm text-muted-foreground">{f.description}</p>}
          </div>
          {err && <p role="alert" className="font-bold text-destructive">{err}</p>}
          {full && <p className="text-sm font-bold text-muted-foreground">Você já tem {PROMO_LIMIT} promoções ativas. Salve como rascunho ou encerre uma.</p>}
          <Button type="submit" variant="hero" size="xl" disabled={save.isPending || full}>{save.isPending ? "Salvando…" : "Publicar promoção"}</Button>
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="outline" size="lg" className="rounded-2xl" disabled={save.isPending} onClick={() => save.mutate(false)}>Salvar rascunho</Button>
            <Button type="button" variant="ghost" size="lg" className="rounded-2xl" onClick={() => { setCreating(false); setErr(null); }}>Cancelar</Button>
          </div>
        </form>
      ) : (
        <>
          <Button variant="hero" size="xl" onClick={() => { setF(blank()); setCreating(true); }}><Plus />Nova promoção</Button>
          {!rows.length ? <Empty>Crie sua primeira promoção para aparecer na vitrine.</Empty> : (
            <ul className="space-y-3">{rows.map((p) => (
              <li key={p.id} className="space-y-2 rounded-3xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2"><PromoBadge promo={p} /><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${p.st === "ativa" ? "bg-secondary text-primary" : "bg-muted text-muted-foreground"}`}>{statusLabel[p.st]}</span></div>
                <p className="break-words text-lg font-extrabold">{p.title}</p>
                <p className="text-sm text-muted-foreground">Até {fmtValidade(p.ends_at)} · {p.uses_count}{p.max_uses ? ` de ${p.max_uses}` : ""} usos · {p.per_customer_limit} por cliente</p>
                {p.st === "rascunho" && <Button size="lg" className="w-full rounded-2xl" disabled={act.isPending || full} onClick={() => act.mutate({ id: p.id, kind: "publish" })}>Publicar</Button>}
                {(p.st === "ativa" || p.st === "agendada" || p.st === "rascunho") && <Button variant="outline" size="lg" className="w-full rounded-2xl" disabled={act.isPending} onClick={() => { if (confirm("Encerrar esta promoção? Ela sai da vitrine na hora.")) act.mutate({ id: p.id, kind: "end" }); }}>Encerrar</Button>}
              </li>))}
            </ul>)}
        </>
      )}
    </div>
  );
}

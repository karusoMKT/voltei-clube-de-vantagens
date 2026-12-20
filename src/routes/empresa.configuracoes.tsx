import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { queryOptions, useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlanLock } from "@/components/PlanLock";
import { InstallPwaBanner } from "@/components/InstallPwaBanner";
import { NotificationSettings } from "@/components/NotificationSettings";
import { StoreLocationSettings } from "@/components/StoreLocationSettings";
import { getSatisfactionSettings, saveActionSettings } from "@/lib/satisfaction.functions";
import { satisfactionEnabled, actionSettingsSchema } from "@/lib/satisfaction";
const settingsQuery = (companyId: string) => queryOptions({ queryKey: ["empresa","pesquisa",companyId], queryFn: () => getSatisfactionSettings({ data: { companyId } }) });
export const Route = createFileRoute("/empresa/configuracoes")({
  head: () => ({ meta: [{ title: "Pontos por ação · Voltei" }, { name: "description", content: "Configure os pontos por compra, foto, pesquisa e indicação da sua loja." }, { property: "og:title", content: "Pontos por ação · Voltei" }, { property: "og:description", content: "Regras de pontuação personalizadas para o clube da sua loja." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery(context.companyId)),
  component: Settings,
});
function Settings() {
  const { companyId, userId } = Route.useRouteContext();
  const { data } = useSuspenseQuery(settingsQuery(companyId));
  return <div className="space-y-5 px-5 pt-6"><h1 className="text-3xl font-extrabold text-foreground">Configurações</h1><SettingsForm companyId={companyId} data={data} /><StoreLocationSettings companyId={companyId} /><NotificationSettings userId={userId} audience="empresa" /><InstallPwaBanner title="Instale o app Voltei no seu celular para abrir o caixa mais rápido" /></div>;
}
function SettingsForm({ companyId, data }: { companyId: string; data: Awaited<ReturnType<typeof getSatisfactionSettings>> }) {
  const [link, setLink] = useState(data.google_review_url ?? "");
  const [instagram, setInstagram] = useState(data.instagram ?? "");
  const [values, setValues] = useState({ rate: String(data.points_per_real), photo: String(data.points_photo), survey: String(data.google_review_points), referral: String(data.referral_points) });
  const premium = satisfactionEnabled(data.plan, data.active);
  const save = useServerFn(saveActionSettings);
  const qc = useQueryClient();
  const mutation = useMutation({ mutationFn: (data: ReturnType<typeof actionSettingsSchema.parse>) => save({ data }), onSuccess: (r) => { if (!r.ok) { toast.error(r.message); return; } toast.success(r.message); qc.invalidateQueries({ queryKey: ["empresa"] }); qc.invalidateQueries({ queryKey: ["cliente"] }); }, onError: () => toast.error("Não conseguimos salvar agora.") });
  const field = (key: keyof typeof values, label: string, isPremium = false) => <div className="space-y-2"><Label htmlFor={`${key}-points`}>{label}{isPremium && <span className="ml-2 text-xs text-primary">Premium</span>}</Label><Input id={`${key}-points`} type="number" min={0} max={key === "rate" ? 1000 : 2147483647} step={key === "rate" ? "any" : 1} required disabled={mutation.isPending || !data.active || (isPremium && !premium)} className="h-12 rounded-2xl" value={values[key]} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} /></div>;
  return <form className="space-y-5 pb-6" onSubmit={(e) => { e.preventDefault(); const r = actionSettingsSchema.safeParse({ companyId, url: link, instagram, ...values }); if (!r.success) { toast.error(r.error.issues[0]?.message ?? "Confira os campos."); return; } mutation.mutate(r.data); }}>
    <h2 className="text-xl font-extrabold">Pontos por ação</h2>
    {field("rate", "Pontos por R$ 1 em compras")}
    {field("referral", "Pontos por indicação de amigo")}
    <p className="text-sm text-muted-foreground">Uma única indicação por amigo, na primeira compra no Voltei. O bônus é o da loja dessa compra.</p>
    {field("photo", "Pontos por foto no Instagram", true)}
    {field("survey", "Pontos pela opinião no Voltei", true)}
    <div className="space-y-2"><Label htmlFor="company-instagram">Instagram da loja (opcional)</Label><Input id="company-instagram" autoCapitalize="none" autoCorrect="off" placeholder="@sualoja" disabled={mutation.isPending} className="h-12 rounded-2xl" value={instagram} onChange={(e) => setInstagram(e.target.value)} /></div>
    <p className="text-sm text-muted-foreground">É esse @ que mostramos ao cliente na hora de marcar a loja.</p>
    {!premium && <PlanLock title="Foto, pesquisa de satisfação e link do Google" plan="Premium" />}
    <div className="space-y-2"><Label htmlFor="google-url">Link da empresa no Google (opcional)</Label><Input id="google-url" type="url" placeholder="https://g.page/..." disabled={!premium || mutation.isPending} className="h-12 rounded-2xl" value={link} onChange={(e) => setLink(e.target.value)} /></div>
    <p className="text-sm text-muted-foreground">Pontos pela pesquisa interna, independentemente da nota. Avaliar no Google é opcional e não dá pontos extras.</p>
    <Button type="submit" variant="hero" size="xl" disabled={mutation.isPending || !data.active}><Save />{mutation.isPending ? "Salvando..." : "Salvar configurações"}</Button>
  </form>;
}

import { PartnerStores } from "@/components/PartnerStores";
import { useCustomerWallet } from "@/components/CustomerWallet";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Instagram } from "lucide-react";
import { CompanyWhatsappLink } from "@/components/CompanyWhatsappLink";
import { PhotoActionCard } from "@/components/PhotoActionCard";
import { PushOptInBanner } from "@/components/PushOptInBanner";
import { NearbyStoreBanner } from "@/components/NearbyStoreBanner";
import { TodayPromos } from "@/components/TodayPromos";
import { InviteCard } from "@/components/InviteCard";
import { SatisfactionCard } from "@/components/SatisfactionCard";
import { GoogleInvitation } from "@/components/GoogleInvitation";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loading } from "@/components/Empty";
import { firstName, historicoQuery, photosQuery, proximoPremio, tipoLabel } from "@/lib/cliente-data";

export const Route = createFileRoute("/cliente/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Início · Voltei" },
      { name: "description", content: "Seus pontos e prêmios no Voltei." },
      { property: "og:title", content: "Início · Voltei" },
      { property: "og:description", content: "Seus pontos e prêmios no Voltei." },
    ],
  }),
  component: Inicio,
});

const fmtData = (d: string) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

function Inicio() {
  const { data, isPending, companyId } = useCustomerWallet();
  const { data: historico } = useQuery(historicoQuery(companyId));
  const { data: photos } = useQuery(photosQuery(companyId));
  if (isPending || !data) return <Loading />;
  const m = data.membership;
  const balance = m?.balance ?? 0;
  const prox = proximoPremio(balance, data.rewards);
  const pct = prox ? Math.min(100, Math.round((balance / prox.cost_points) * 100)) : 100;
  const pendingPhoto = photos?.find((p) => p.status === "pendente") ?? null;

  return (
    <div className="space-y-6 px-5 pt-6">
      <h1 className="text-2xl font-extrabold leading-tight text-foreground">
        Oi, {firstName(data.profile.full_name)}! <span className="block font-semibold text-muted-foreground">Que bom te ver de novo.</span>
      </h1>

      {m ? (
        <section className="rounded-3xl bg-primary p-6 text-primary-foreground shadow-lg shadow-primary/25">
          <p className="text-sm font-bold opacity-80">{m.companyName}</p>
          <p className="mt-1 text-5xl font-extrabold">{balance}<span className="ml-2 text-lg font-bold opacity-80">pontos</span></p>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-primary-foreground/20">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm font-semibold">
            {prox ? `Faltam ${prox.cost_points - balance} pontos para ${prox.name}` : "Você já pode resgatar um prêmio!"}
          </p>
        </section>
      ) : (
        <Empty>Você ainda não está no clube de nenhuma loja. Peça o link no balcão.</Empty>
      )}

      <NearbyStoreBanner userId={data.profile.id} />

      <TodayPromos />

      <PushOptInBanner hasMembership={data.memberships.length > 0} />

      <InviteCard customerId={data.profile.id} />

      {m?.photoEnabled && <PhotoActionCard points={m.photoPoints} instagram={m.instagram} pending={!!pendingPhoto} />}
      {m?.surveyEnabled && <SatisfactionCard key={m.companyId} companyId={m.companyId} userId={data.profile.id} points={m.surveyPoints} url={m.googleUrl} />}

      <section>
        <h2 className="mb-3 text-lg font-extrabold text-foreground">Histórico recente</h2>
        {pendingPhoto && <p className="mb-3 rounded-2xl bg-secondary px-4 py-3 text-sm font-bold">Foto enviada, aguardando aprovação.<span className="mt-1 block font-normal text-muted-foreground">{fmtData(pendingPhoto.created_at)}</span></p>}
        {historico && historico.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
            {historico.map((t) => (
              <li key={t.id} className="px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-foreground">{tipoLabel[t.type] ?? t.type}</p>
                  <p className="text-sm text-muted-foreground">{fmtData(t.created_at)}</p>
                </div>
                <span className={`text-lg font-extrabold ${t.points >= 0 ? "text-primary" : "text-muted-foreground"}`}>
                  {t.points > 0 ? `+${t.points}` : t.points}
                </span>
                </div>
                {t.type === "pesquisa" && m && <div className="mt-3"><GoogleInvitation submitted url={m.googleUrl} /></div>}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Suas compras e resgates aparecem aqui.</Empty>
        )}
      </section>

      <PartnerStores />

      <a
        href="https://www.instagram.com/voltei.club"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-secondary/50"
      >
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cream text-primary">
          <Instagram className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold leading-tight text-foreground">Siga o Voltei no Instagram</p>
          <p className="mt-1 text-sm text-muted-foreground">Fique por dentro das novidades, dicas e novas lojas parceiras.</p>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-extrabold text-primary">
            @voltei.club
            <ExternalLink aria-hidden className="h-3.5 w-3.5" />
          </span>
        </div>
      </a>

      <CompanyWhatsappLink variant="card" />
    </div>
  );
}

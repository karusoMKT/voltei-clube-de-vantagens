import { createFileRoute } from "@tanstack/react-router";
import { CaixaPanel } from "@/components/CaixaPanel";
import { PhotoReviews } from "@/components/PhotoReviews";

export const Route = createFileRoute("/caixa/")({
  head: () => ({
    meta: [
      { title: "Caixa · Voltei" },
      { name: "description", content: "Leia o QR ou o WhatsApp do cliente e lance a compra." },
      { property: "og:title", content: "Caixa · Voltei" },
      { property: "og:description", content: "Leia o QR ou o WhatsApp do cliente e lance a compra." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const { companyId, company } = Route.useRouteContext();
  return <>
    <CaixaPanel companyId={companyId} />
    {company?.plan === "premium" && <div className="px-5 pt-6"><PhotoReviews companyId={companyId} /></div>}
  </>;
}

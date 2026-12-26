import { useEffect } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Store, Gift } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndLeave } from "@/lib/logout";
import { loadOwnerUnits } from "@/lib/owner-units";
import { OwnerBusinessProvider, OwnerUnitSelector } from "@/components/OwnerBusinessContext";
import { getSessionInfo, homeFor, isStaff } from "@/lib/session";

export const Route = createFileRoute("/caixa")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const info = await getSessionInfo();
    if (!info) throw redirect({ to: "/entrar" });
    if (!isStaff(info.role)) throw redirect({ to: homeFor(info.role) });
    if (info.role === "dono") {
      const { units, active } = await loadOwnerUnits(info.userId, info.companyId);
      if (!active) throw redirect({ to: "/cliente" });
      return { companyId: active.id, company: active, units, userId: info.userId };
    }
    if (!info.companyId) throw redirect({ to: "/cliente" });
    const companyId = info.companyId;
    const company = await context.queryClient.ensureQueryData({ queryKey: ["layout-company-caixa", companyId], staleTime: 60_000, queryFn: async () => (await supabase.from("companies").select("name,logo_url,city,plan").eq("id", companyId).maybeSingle()).data });
    return { companyId, company: company ?? undefined, units: [], userId: info.userId };
  },
  component: Layout,
});

function Layout() {
  const { companyId, company, units, userId } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const channel = supabase
      .channel(`caixa-${companyId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "redemptions", filter: `company_id=eq.${companyId}` },
        () => qc.invalidateQueries({ queryKey: ["empresa"] }))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "redemptions", filter: `company_id=eq.${companyId}` },
        () => qc.invalidateQueries({ queryKey: ["empresa"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, qc]);
  return (
    <OwnerBusinessProvider userId={userId} activeBusinessId={companyId} units={units}><AppShell key={companyId}
      beforeContent={<OwnerUnitSelector />}
      company={company}
      area="Caixa"
      onSignOut={() => signOutAndLeave({ queryClient: qc, navigate })}
      tabs={[
        { to: "/caixa", label: "Caixa", icon: Store, exact: true },
        { to: "/caixa/resgates", label: "Resgates", icon: Gift },
      ]}
    /></OwnerBusinessProvider>
  );
}

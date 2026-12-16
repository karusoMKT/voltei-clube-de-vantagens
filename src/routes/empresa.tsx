import { useEffect } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Store, CheckCircle2, Gift, BarChart3, Users, Settings, Tag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NotificationBell } from "@/components/NotificationBell";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndLeave } from "@/lib/logout";
import { getSessionInfo, homeFor } from "@/lib/session";

export const Route = createFileRoute("/empresa")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const info = await getSessionInfo();
    if (!info) throw redirect({ to: "/entrar" });
    if (info.role !== "dono" || !info.companyId) throw redirect({ to: homeFor(info.role) === "/empresa" ? "/cliente" : homeFor(info.role) });
    const companyId = info.companyId;
    const c = await context.queryClient.ensureQueryData({ queryKey: ["layout-company", companyId], staleTime: 60_000, queryFn: async () => (await supabase.from("companies").select("plan,name,logo_url,city").eq("id", companyId).maybeSingle()).data });
    return { userId: info.userId, companyId: info.companyId, plan: c?.plan ?? "basic", company: c ?? undefined };
  },
  component: Layout,
});

function Layout() {
  const { companyId, company, userId } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    const channel = supabase
      .channel(`empresa-${companyId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "redemptions", filter: `company_id=eq.${companyId}` },
        () => qc.invalidateQueries({ queryKey: ["empresa"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "photo_submissions", filter: `company_id=eq.${companyId}` },
        () => qc.invalidateQueries({ queryKey: ["empresa"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [companyId, qc]);

  return (
    <AppShell
      company={company}
      area="Empresa"
      headerExtra={<NotificationBell userId={userId} audience="empresa" />}
      onSignOut={() => signOutAndLeave({ queryClient: qc, navigate })}
      tabs={[
        { to: "/empresa", label: "Caixa", icon: Store, exact: true },
        { to: "/empresa/aprovar", label: "Aprovar", icon: CheckCircle2 },
        { to: "/empresa/promocoes", label: "Promoções", icon: Tag },
        { to: "/empresa/premios", label: "Prêmios", icon: Gift },
        { to: "/empresa/resumo", label: "Resumo", icon: BarChart3 },
      ]}
      beforeContent={
        <nav aria-label="Atalhos da loja" className="flex gap-2 px-5 pt-3">
          {([["/empresa/equipe", "Equipe", Users], ["/empresa/configuracoes", "Config.", Settings]] as const).map(([to, label, Icon]) => (
            <Link key={to} to={to} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-extrabold text-muted-foreground" activeProps={{ className: "border-primary text-primary" }}>
              <Icon className="h-4 w-4" />{label}
            </Link>))}
        </nav>
      }
    />
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Gift, MapPin, Store, Tag, Trophy, Users, BarChart3 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { dispatchPush } from "@/lib/notifications.functions";
import {
  badgeLabel, markRead, notificationCompanyId, notificationTarget, timeAgo, unreadCount,
  type AppNotification, type Audience,
} from "@/lib/notifications";

export const notificationsQuery = (userId: string, companyId?: string) => queryOptions({
  queryKey: ["notifications", userId, ...(companyId ? [companyId] : [])],
  queryFn: async (): Promise<AppNotification[]> => {
    let query = supabase.from("notifications")
      .select("id,type,title,body,action_url,metadata,read_at,created_at")
      .eq("user_id", userId);
    if (companyId) query = query.eq("company_id", companyId);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error("Não conseguimos carregar seus avisos.");
    return data;
  },
});

const ICONS: Record<string, LucideIcon> = {
  new_reward: Gift, new_promotion: Tag, new_store: Store, nearby_store: MapPin,
  member_milestone: Users, weekly_ranking: Trophy, weekly_rewards: BarChart3,
};

export function NotificationBell({ userId, audience, onOpenCompany, companyId }: {
  userId: string; audience: Audience; companyId?: string; onOpenCompany?: ((companyId: string) => void) | undefined;
}) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const flush = useServerFn(dispatchPush);
  const { data: list = [] } = useQuery(notificationsQuery(userId, companyId));
  const unread = unreadCount(list);
  const key = notificationsQuery(userId, companyId).queryKey;

  // Avisos novos aparecem sozinhos.
  useEffect(() => {
    const channel = supabase
      .channel(`avisos-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => qc.invalidateQueries({ queryKey: ["notifications", userId] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, qc]);

  // Ao abrir o app, entrega no celular o que ainda estiver pendente.
  useEffect(() => { flush().catch(() => {}); }, [flush]);

  async function read(id: string | null) {
    const previous = qc.getQueryData(key);
    qc.setQueryData(key, (current) => markRead(current ?? [], id));
    const targets = id ? [id] : list.filter((n) => !n.read_at).map((n) => n.id);
    const results = companyId ? await Promise.all(targets.map((target) => supabase.rpc("marcar_notificacoes_lidas", { _id: target }))) : [await supabase.rpc("marcar_notificacoes_lidas", id ? { _id: id } : {})];
    const error = results.find((r) => r.error)?.error;
    if (error) { qc.setQueryData(key, previous); toast.error("Não conseguimos marcar como lido."); }
  }

  function openItem(n: AppNotification) {
    if (!n.read_at) void read(n.id);
    const to = notificationTarget(n.action_url, audience);
    if (!to) return;
    const companyId = notificationCompanyId(n.metadata);
    if (companyId && n.type !== "new_store") onOpenCompany?.(companyId);
    setOpen(false);
    void navigate({ to });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"}
          className="relative h-12 w-12 shrink-0 rounded-2xl border border-border bg-card p-0 text-muted-foreground hover:text-foreground">
          <Bell className="h-5 w-5" />
          {unread > 0 && <span aria-hidden className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-extrabold text-accent-foreground">{badgeLabel(unread)}</span>}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 bg-background p-0 sm:max-w-md">
        <SheetHeader className="space-y-1 border-b border-border px-5 pb-4 pt-6 text-left">
          <SheetTitle className="text-2xl font-extrabold">Notificações</SheetTitle>
          <SheetDescription>{unread ? `${unread} ${unread === 1 ? "aviso novo" : "avisos novos"}` : "Tudo em dia por aqui."}</SheetDescription>
          {unread > 0 && <Button type="button" variant="ghost" onClick={() => void read(null)} className="min-h-12 self-start px-0 font-extrabold text-primary hover:bg-transparent">Marcar todas como lidas</Button>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center text-muted-foreground">
              <BellOff className="h-10 w-10" />
              <p className="font-bold">Você ainda não tem avisos.</p>
              <p className="text-sm">{audience === "cliente" ? "Novos prêmios, promoções e lojas aparecem aqui." : "Marcos do clube e resumos da semana aparecem aqui."}</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {list.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => openItem(n)}
                      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-2xl border p-3 text-left transition-colors ${n.read_at ? "border-border bg-card" : "border-primary/30 bg-secondary"}`}>
                      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary"><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0">
                        <span className="block break-words font-extrabold text-foreground">{n.title}</span>
                        <span className="block break-words text-sm text-muted-foreground">{n.body}</span>
                        <span className="mt-1 block text-xs font-bold text-muted-foreground">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Não lida</span></span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

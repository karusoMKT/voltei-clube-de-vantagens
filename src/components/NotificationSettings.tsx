import { useEffect, useState } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CATEGORIES, wantsNotification, type Audience, type NotificationCategory, type NotificationPrefs } from "@/lib/notifications";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/push";

const prefsQuery = (userId: string) => queryOptions({
  queryKey: ["notification-prefs", userId],
  queryFn: async (): Promise<Partial<NotificationPrefs> | null> => {
    const { data, error } = await supabase.from("notification_preferences")
      .select("new_rewards,new_promotions,new_stores,member_milestones,weekly_ranking,weekly_rewards")
      .eq("user_id", userId).maybeSingle();
    if (error) throw new Error("Não conseguimos carregar suas preferências.");
    return data;
  },
});

const PUSH_HINT: Record<PushState, string> = {
  on: "Este celular recebe os avisos mesmo com o app fechado.",
  off: "Receba os avisos mesmo com o app fechado.",
  denied: "As notificações estão bloqueadas. Libere nas configurações do navegador para ativar.",
  "ios-install": "No iPhone, instale o Voltei na Tela de Início e abra por lá para ativar.",
  unsupported: "Este navegador não recebe notificações. Os avisos continuam no sino do app.",
};

export function NotificationSettings({ userId, audience }: { userId: string; audience: Audience }) {
  const qc = useQueryClient();
  const { data: prefs } = useQuery(prefsQuery(userId));
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    getPushState().then((s) => { if (alive) setPush(s); }).catch(() => { if (alive) setPush("unsupported"); });
    return () => { alive = false; };
  }, []);

  const save = useMutation({
    mutationFn: async ({ key, value }: { key: NotificationCategory; value: boolean }) => {
      const change: Partial<NotificationPrefs> = { [key]: value };
      const { error } = await supabase.from("notification_preferences")
        .upsert({ user_id: userId, updated_at: new Date().toISOString(), ...change }, { onConflict: "user_id" });
      if (error) throw error;
    },
    onMutate: ({ key, value }) => {
      const previous = qc.getQueryData(prefsQuery(userId).queryKey);
      qc.setQueryData(prefsQuery(userId).queryKey, (current) => ({ ...(current ?? {}), [key]: value }));
      return { previous };
    },
    onError: (_e, _v, ctx) => { qc.setQueryData(prefsQuery(userId).queryKey, ctx?.previous); toast.error("Não conseguimos salvar essa preferência."); },
    onSuccess: (_d, { value }) => toast.success(value ? "Aviso ativado." : "Aviso desativado."),
  });

  async function togglePush(next: boolean) {
    setBusy(true);
    try {
      if (next) {
        const r = await enablePush();
        if (r.ok) toast.success(r.message); else toast.error(r.message);
      } else {
        await disablePush();
        toast.success("Notificações desativadas neste celular.");
      }
      setPush(await getPushState());
    } catch { toast.error("Não conseguimos mudar as notificações agora."); }
    finally { setBusy(false); }
  }

  const canPush = push === "on" || push === "off";
  return (
    <section aria-labelledby="notif-title" className="space-y-4 rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"><BellRing className="h-5 w-5" /></span>
        <h2 id="notif-title" className="text-xl font-extrabold">Notificações</h2>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-4">
        <div className="min-w-0">
          <Label htmlFor="push-switch" className="text-base font-extrabold">Notificações no celular</Label>
          <p className="text-sm text-muted-foreground">{push ? PUSH_HINT[push] : "Verificando este aparelho..."}</p>
        </div>
        <Switch id="push-switch" checked={push === "on"} disabled={!canPush || busy} onCheckedChange={togglePush} />
      </div>
      <ul className="divide-y divide-border">
        {CATEGORIES[audience].map(({ key, label, hint }) => (
          <li key={key} className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
            <div className="min-w-0">
              <Label htmlFor={`notif-${key}`} className="text-base font-bold">{label}</Label>
              <p className="text-sm text-muted-foreground">{hint}</p>
            </div>
            <Switch id={`notif-${key}`} checked={wantsNotification(prefs, key)} disabled={prefs === undefined}
              onCheckedChange={(value) => save.mutate({ key, value })} />
          </li>
        ))}
      </ul>
    </section>
  );
}

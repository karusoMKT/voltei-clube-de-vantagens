import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { anonymizedProfile, canSelfDelete, deletedEmail } from "./account-deletion";

/**
 * O cliente apaga o próprio perfil. O id vem só da sessão verificada.
 * Anonimiza em vez de apagar, para manter compras, resgates e indicações.
 */
export const deleteMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: role } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).maybeSingle();
    if (!canSelfDelete(role?.role)) return { ok: false as const, message: "Contas da equipe ou admin não podem ser excluídas por aqui." };

    const { error: pErr } = await supabaseAdmin.from("profiles").update(anonymizedProfile()).eq("id", userId);
    if (pErr) { console.error("delete profile", pErr); return { ok: false as const, message: "Não conseguimos excluir seu perfil agora." }; }

    // Remove os prints do cliente (arquivos pessoais); os registros ficam.
    const { data: files } = await supabaseAdmin.storage.from("prints").list(userId, { limit: 1000 });
    if (files?.length) await supabaseAdmin.storage.from("prints").remove(files.map((f) => `${userId}/${f.name}`));

    // Perfil removido não recebe mais avisos, nem no app nem no celular.
    await supabaseAdmin.from("push_subscriptions").delete().eq("user_id", userId);
    await supabaseAdmin.from("notifications").delete().eq("user_id", userId);
    await supabaseAdmin.from("notification_preferences").upsert({ user_id: userId, new_rewards: false, new_promotions: false, new_stores: false, member_milestones: false, weekly_ranking: false, weekly_rewards: false, nearby_stores: false }, { onConflict: "user_id" });

    const { error: aErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      email: deletedEmail(userId),
      password: crypto.randomUUID() + crypto.randomUUID(),
      user_metadata: {},
      ban_duration: "876000h",
    });
    if (aErr) { console.error("delete auth", aErr); return { ok: false as const, message: "Não conseguimos encerrar seu acesso agora." }; }
    return { ok: true as const };
  });

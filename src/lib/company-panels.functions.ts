import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { clubMetricsSchema, rateSchema, rewardSchema, summaryPeriodSchema, summarySchema } from "./company-panels";
import { awardSchema, premiumSummarySchema } from "./premium-summary";
import { dispatchPendingPush } from "./push.server";

const companySchema = z.object({ companyId: z.string().uuid() });
export const getCompanyRewards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff_of", { _company: data.companyId });
    if (!staff) throw new Error("Você não tem acesso a esta loja.");
    const { data: company, error } = await context.supabase.from("companies").select("id,name,points_per_real").eq("id", data.companyId).single();
    if (error) throw new Error("Não conseguimos carregar a loja agora.");
    const { data: rewards, error: rewardError } = await context.supabase.from("rewards").select("id,name,cost_reais,cost_points,active,image_url").eq("company_id",data.companyId).order("cost_points");
    if (rewardError) throw new Error("Não conseguimos carregar os prêmios agora.");
    return { company, rewards };
  });
export const saveCompanyRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ rate: rateSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("salvar_regra_pontos", { _company_id: data.companyId, _points_per_real: data.rate });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Regra de pontos salva!" };
  });
export const createCompanyReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => rewardSchema.merge(companySchema).parse(input))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("criar_premio", { _company_id: data.companyId, _name: data.name, _cost_reais: data.costReais, _cost_points: data.costPoints });
    if (!error) await dispatchPendingPush();
    return error ? { ok: false, message: error.message, id: null } : { ok: true, message: "Prêmio criado!", id: id as string };
  });
export const updateCompanyReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => rewardSchema.extend({ rewardId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("editar_premio", { _reward_id: data.rewardId, _name: data.name, _cost_reais: data.costReais, _cost_points: data.costPoints });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Prêmio atualizado!" };
  });
export const toggleCompanyReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ rewardId: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("ativar_premio", { _reward_id: data.rewardId, _active: data.active });
    if (!error && data.active) await dispatchPendingPush();
    return error ? { ok: false, message: error.message } : { ok: true, message: data.active ? "Prêmio ativado!" : "Prêmio desativado." };
  });
export const getCompanySummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: summary, error } = await context.supabase.rpc("resumo_empresa", { _company_id: data.companyId });
    if (error) throw new Error(error.message);
    const { data: company } = await context.supabase.from("companies").select("name,plan").eq("id",data.companyId).single();
    const parsed = summarySchema.parse(summary);
    const premium = company?.plan === "premium";
    let top: { id: string; name: string | null; balance: number }[] = [];
    if (premium) {
      const { data: rows } = await context.supabase.from("memberships").select("customer_id,points_balance,profiles(full_name)").eq("company_id", data.companyId).order("points_balance", { ascending: false }).limit(5);
      top = (rows ?? []).map((r) => ({ id: r.customer_id, name: r.profiles?.full_name ?? null, balance: r.points_balance }));
    }
    return { ...parsed, inactive: premium ? parsed.inactive : [], premium, top, companyName: company?.name ?? "" };
  });
export const getClubMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ period: summaryPeriodSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("metricas_clube", { _company_id: data.companyId, _period: data.period });
    if (error) throw new Error(error.message);
    return clubMetricsSchema.parse(res);
  });
export const getPremiumSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ days: z.union([z.literal(15), z.literal(30), z.literal(60)]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("resumo_premium", { _company_id: data.companyId, _inactive_days: data.days });
    if (error) throw new Error(error.message);
    return premiumSummarySchema.parse(res);
  });
export const logReactivation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ customerId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("registrar_reativacao", { _company_id: data.companyId, _customer_id: data.customerId });
    return error ? { ok: false, message: error.message } : { ok: true, message: "" };
  });
export const awardCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ customerId: z.string().uuid(), award: awardSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const a = data.award;
    const { data: res, error } = await context.supabase.rpc("premiar_cliente", {
      _company_id: data.companyId, _customer_id: data.customerId,
      _points: a.kind === "points" ? a.points : 0, _reward_id: (a.kind === "reward" ? a.rewardId : null) as string,
    });
    if (error) return { ok: false, message: error.message };
    const r = res as { points?: number; reward?: string; code?: string };
    return { ok: true, message: r.reward ? `Prêmio "${r.reward}" enviado! Código ${r.code}.` : `+${r.points} pontos enviados!` };
  });

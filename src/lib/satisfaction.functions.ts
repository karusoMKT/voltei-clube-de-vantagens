import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { actionSettingsSchema, satisfactionSettingsSchema, satisfactionResponseSchema } from "./satisfaction";
export const getSatisfactionSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner } = await context.supabase.rpc("is_owner_of", { _company: data.companyId });
    if (!owner) throw new Error("Você não tem acesso às configurações desta loja.");
    const { data: company, error } = await context.supabase.from("companies").select("google_review_url,google_review_points,points_photo,referral_points,points_per_real,instagram,plan,active").eq("id",data.companyId).single();
    if (error) throw new Error("Não conseguimos carregar as configurações.");
    return company;
  });
export const saveSatisfactionSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => satisfactionSettingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("salvar_configuracao_pesquisa", { _company_id: data.companyId, _url: data.url, _points: data.points });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Configurações salvas!" };
  });
export const submitSatisfaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => satisfactionResponseSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: balance, error } = await context.supabase.rpc("responder_pesquisa", { _company_id: data.companyId, _rating: data.rating });
    if (error) return { ok: false, message: error.message, balance: null, points: null };
    const { data: response, error: responseError } = await context.supabase.from("satisfaction_responses").select("points_awarded").eq("company_id", data.companyId).eq("customer_id", context.userId).single();
    if (responseError) return { ok: true, message: "Opinião registrada!", balance, points: null };
    return { ok: true, message: "Obrigada pela sua opinião!", balance, points: response.points_awarded };
  });

export const saveActionSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => actionSettingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("salvar_pontos_acoes", { _company_id: data.companyId, _photo: data.photo, _survey: data.survey, _referral: data.referral, _rate: data.rate, _url: data.url, _instagram: data.instagram || null });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Pontos por ação salvos!" };
  });

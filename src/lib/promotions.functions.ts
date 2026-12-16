import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { dispatchPendingPush } from "./push.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { promotionSchema } from "./promotions";

const companySchema = z.object({ companyId: z.string().uuid() });
const idSchema = z.object({ id: z.string().uuid() });

export const listCompanyPromotions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("promotions")
      .select("id,title,kind,discount_type,discount_value,gift,buy_qty,pay_qty,description,starts_at,ends_at,max_uses,per_customer_limit,uses_count,status,created_at")
      .eq("company_id", data.companyId).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error("Não conseguimos carregar as promoções.");
    return rows;
  });

export const createPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid(), promo: promotionSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const p = data.promo;
    const { error } = await context.supabase.rpc("salvar_promocao", {
      _company_id: data.companyId, _title: p.title, _kind: p.kind, _discount_type: p.discountType,
      _discount_value: p.discountValue ?? 0, _gift: p.gift, _buy_qty: p.buyQty ?? 0, _pay_qty: p.payQty ?? 0,
      _description: p.description, _starts_at: new Date(p.startsAt).toISOString(), _ends_at: new Date(p.endsAt).toISOString(),
      _max_uses: p.maxUses as number, // null = sem limite
      _per_customer_limit: p.perCustomerLimit, _publish: p.publish,
    });
    if (!error && p.publish) await dispatchPendingPush();
    return error ? { ok: false, message: error.message } : { ok: true, message: p.publish ? "Promoção publicada!" : "Rascunho salvo." };
  });

export const publishPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("publicar_promocao", { _id: data.id });
    if (!error) await dispatchPendingPush();
    return error ? { ok: false, message: error.message } : { ok: true, message: "Promoção publicada!" };
  });

export const endPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("encerrar_promocao", { _id: data.id });
    return error ? { ok: false, message: error.message } : { ok: true, message: "Promoção encerrada." };
  });

export const storefrontPromotions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("promocoes_vitrine");
    if (error) throw new Error("Não conseguimos carregar as promoções.");
    return data;
  });

export const claimPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((input: unknown) => idSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("quero_promocao", { _promotion_id: data.id });
    if (error) throw new Error(error.message);
    return z.object({ code: z.string(), expires_at: z.string() }).parse(res);
  });

export const redeemPromotionCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ companyId: z.string().uuid(), customerId: z.string().uuid(), code: z.string().trim().min(4, "Digite o código.").max(12) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: res, error } = await context.supabase.rpc("usar_codigo_promocao", { _company_id: data.companyId, _customer_id: data.customerId, _code: data.code });
    if (error) return { ok: false as const, message: error.message };
    const r = res as { title: string; kind: string; discount_type: string | null; discount_value: number | null; gift: string | null; buy_qty: number | null; pay_qty: number | null };
    return { ok: true as const, promo: r };
  });

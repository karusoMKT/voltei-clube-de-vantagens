import { z } from "zod";
import { imageSize } from "image-size";
import { validatePhotoFile } from "./photo-rules";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { companySchema, ownerSchema } from "./plans";
import { phoneToEmail } from "./cadastro";
import { ownerLinkSchema } from "./owner-units";

type Ctx = { supabase: { rpc: (fn: "is_admin") => PromiseLike<{ data: boolean | null }> } };
async function assertAdmin(context: Ctx) {
  const { data } = await context.supabase.rpc("is_admin");
  if (!data) throw new Error("Somente o admin pode fazer isso.");
}

export const listCompanies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase.from("companies").select("id,name,slug,plan,active,monthly_fee,billing_type,logo_url,city,state,address").order("created_at", { ascending: false });
    if (error) throw new Error("Não conseguimos carregar as empresas.");
    const { data: owners, error: ownerError } = await context.supabase.from("company_owners").select("user_id,company_id,profiles(full_name)").order("created_at");
    if (ownerError) throw new Error("Não conseguimos carregar os vínculos dos donos.");
    const counts = new Map<string, number>();
    for (const owner of owners ?? []) counts.set(owner.user_id, (counts.get(owner.user_id) ?? 0) + 1);
    return data.map((c) => ({ ...c, monthly_fee: Number(c.monthly_fee), hasOwner: (owners ?? []).some((o) => o.company_id === c.id),
      owners: (owners ?? []).filter((o) => o.company_id === c.id).map((o) => ({ userId: o.user_id, name: o.profiles?.full_name ?? "Dono", unitCount: counts.get(o.user_id) ?? 0 })) }));
  });

export const createCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("admin_criar_empresa" as never, { _name: data.name, _slug: data.slug, _plan: data.plan, _monthly_fee: data.monthlyFee } as never);
    if (error) {
      const msg = /duplicate|unique/i.test(error.message) ? "Esse endereço (slug) já está em uso. Escolha outro." : /admin/i.test(error.message) ? "Somente o admin pode criar empresas." : `Não conseguimos criar a empresa: ${error.message}`;
      return { ok: false as const, message: msg, id: null };
    }
    return { ok: true as const, message: "Empresa criada!", id: id as unknown as string };
  });

export const createOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ownerSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: company } = await supabaseAdmin.from("companies").select("id").eq("id", data.companyId).maybeSingle();
    if (!company) return { ok: false, message: "Empresa não encontrada." };
    const { data: existing } = await supabaseAdmin.from("profiles").select("id").eq("phone", data.phone).maybeSingle();
    if (existing) return { ok: false, message: "Esse WhatsApp já tem conta no Voltei." };
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: phoneToEmail(data.phone), password: data.pin, email_confirm: true, user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) {
      const dup = /already|registered|exists/i.test(error?.message ?? "");
      return { ok: false, message: dup ? "Esse WhatsApp já tem conta no Voltei." : `Não conseguimos criar o acesso: ${error?.message ?? "erro desconhecido"}` };
    }
    const id = created.user.id;
    const { error: e1 } = await supabaseAdmin.from("profiles").upsert({ id, full_name: data.fullName, phone: data.phone }, { onConflict: "id" });
    const { error: e2 } = e1 ? { error: null } : await supabaseAdmin.from("user_roles").upsert({ user_id: id, role: "dono", company_id: data.companyId }, { onConflict: "user_id" });
    if (e1 || e2) {
      await supabaseAdmin.auth.admin.deleteUser(id);
      return { ok: false, message: `Não conseguimos salvar o ${e1 ? "perfil" : "cargo"} do dono: ${(e1 ?? e2)!.message}` };
    }
    return { ok: true, message: "Acesso do dono criado!" };
  });

export const updateCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => companySchema.extend({ id: z.string().uuid(), active: z.boolean(), logoUrl: z.string().url().nullable() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.rpc("admin_editar_empresa", { _id: data.id, _name: data.name, _slug: data.slug, _plan: data.plan, _monthly_fee: data.monthlyFee, _city: data.city, _logo_url: data.logoUrl ?? "", _active: data.active, _address: data.address });
    if (!error) { const r = await context.supabase.rpc("admin_definir_estado", { _id: data.id, _state: data.state }); if (r.error) throw new Error(r.error.message); }
    if (!error) { const r = await context.supabase.rpc("admin_definir_cobranca", { _id: data.id, _billing_type: data.billingType }); if (r.error) throw new Error(r.error.message); }
    if (error) throw new Error(error.message);
    // Loja nova ativa na cidade: entrega o aviso também no celular dos clientes.
    const { dispatchPendingPush } = await import("./push.server");
    await dispatchPendingPush();
    return { ok: true };
  });

export const deleteCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.rpc("admin_excluir_empresa" as never, { _id: data.id } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const uploadCompanyLogo = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Escolha uma logo.");
    const companyId = z.string().uuid().parse(input.get("companyId"));
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Escolha uma logo.");
    validatePhotoFile(file);
    return { companyId, file };
  }).handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: company } = await context.supabase.from("companies").select("id").eq("id", data.companyId).single();
    if (!company) throw new Error("Empresa não encontrada.");
    const bytes = new Uint8Array(await data.file.arrayBuffer());
    let image;
    try { image = imageSize(bytes); } catch { throw new Error("Escolha uma imagem JPG, PNG ou WebP."); }
    if (!image.width || !image.height || !["jpg", "png", "webp"].includes(image.type ?? "")) throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
    const ext = image.type === "jpg" ? "jpg" : image.type === "png" ? "png" : "webp";
    const path = `${data.companyId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await context.supabase.storage.from("company-logos").upload(path, bytes, { contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}` });
    if (error) throw new Error(`Não conseguimos enviar a logo: ${error.message}`);
    return context.supabase.storage.from("company-logos").getPublicUrl(path).data.publicUrl;
  });

export const searchOwners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ query: z.string().trim().max(100) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owners, error } = await context.supabase.rpc("admin_buscar_donos", { _query: data.query });
    if (error) throw new Error("Não conseguimos buscar os donos.");
    return owners ?? [];
  });
export const linkOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ownerLinkSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("admin_vincular_dono", { _user_id: data.userId, _company_id: data.companyId });
    if (error) throw new Error(error.message);
    return { ok: true, message: "Unidade vinculada ao dono!" };
  });

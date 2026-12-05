import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PLANS } from "@/lib/plans";

const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const service = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const live = process.env["VOLTEI_PLANS_LIVE"] === "1" && !!(url && key && service);
function connection(apiKey: string | undefined) {
  if (!url || !apiKey) throw new Error("Ambiente de testes incompleto");
  return createClient(url, apiKey, { auth: { persistSession: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (apiKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${apiKey}`) headers.delete("Authorization");
    headers.set("apikey", apiKey);
    return fetch(input, { ...init, headers });
  } } });
}

describe.skipIf(!live)("dois planos no banco real", () => {
  let serviceClient: SupabaseClient, administrator: SupabaseClient, owner: SupabaseClient;
  const users: string[] = [], stores: string[] = [];
  const tag = crypto.randomUUID().slice(0, 8);
  function store(index: number) {
    const id = stores[index];
    if (!id) throw new Error("Loja de teste ausente");
    return id;
  }
  async function account(role: "admin" | "dono", companyId?: string) {
    const email = `plans-${tag}-${users.length}@voltei.app`, password = crypto.randomUUID();
    const created = await serviceClient.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error || !created.data.user) throw created.error ?? new Error("Conta ausente");
    const id = created.data.user.id;
    users.push(id);
    const assignment = await serviceClient.from("user_roles").upsert({ user_id: id, role, company_id: companyId ?? null }, { onConflict: "user_id" });
    if (assignment.error) throw assignment.error;
    const client = connection(key);
    const signed = await client.auth.signInWithPassword({ email, password });
    if (signed.error) throw signed.error;
    return client;
  }
  beforeAll(async () => {
    serviceClient = connection(service);
    administrator = await account("admin");
    for (const plan of ["basic", "premium"] as const) {
      const result = await administrator.rpc("admin_criar_empresa", { _name: `Plano teste ${tag} ${plan}`, _slug: `plans-${tag}-${plan}`, _plan: plan, _monthly_fee: PLANS[plan].fee });
      if (result.error || !result.data) throw result.error ?? new Error("Loja ausente");
      stores.push(result.data);
    }
    owner = await account("dono", store(0));
  }, 60000);
  afterAll(async () => {
    if (!serviceClient) return;
    for (const id of stores) {
      const removed = await administrator.rpc("admin_excluir_empresa", { _id: id });
      if (removed.error) throw removed.error;
    }
    for (const id of users) {
      const removed = await serviceClient.auth.admin.deleteUser(id);
      if (removed.error) throw removed.error;
    }
  }, 60000);
  it("persiste Básico a 97 e Premium a 147", async () => {
    const result = await administrator.from("companies").select("plan,monthly_fee").in("id", stores).order("plan");
    expect(result.error).toBeNull();
    expect(result.data).toEqual([{ plan: "basic", monthly_fee: 97 }, { plan: "premium", monthly_fee: 147 }]);
  });
  it("não permite contratar Profissional pela RPC", async () => {
    const result = await administrator.rpc("admin_criar_empresa", { _name: "Plano removido", _slug: `retired-${tag}`, _plan: "pro", _monthly_fee: 147 });
    expect(result.error?.message).toMatch(/Plano inválido/);
  });
  it("não permite voltar ao plano removido pela edição ou escrita direta", async () => {
    const result = await administrator.rpc("admin_editar_empresa", { _id: store(0), _name: "Plano teste", _slug: `plans-${tag}-basic`, _plan: "pro", _monthly_fee: 147, _city: "", _logo_url: "", _active: true, _address: "" });
    expect(result.error?.message).toMatch(/Plano ou mensalidade inválidos/);
    expect((await serviceClient.from("companies").update({ plan: "pro" }).eq("id", store(0))).error?.code).toBe("23514");
  });
  it("Básico bloqueia calculadora e Premium libera todos os recursos", async () => {
    for (const feature of ["calculator", "premium"]) {
      const basic = await serviceClient.rpc("company_plan_allows", { _company: store(0), _feature: feature });
      const premium = await serviceClient.rpc("company_plan_allows", { _company: store(1), _feature: feature });
      expect(basic.error).toBeNull();
      expect(basic.data).toBe(false);
      expect(premium.error).toBeNull();
      expect(premium.data).toBe(true);
    }
  });
  it("Básico continua permitindo três prêmios ativos, Premium não tem esse limite", async () => {
    for (const index of [0, 1]) {
      for (let i = 0; i < 4; i++) {
        const result = await administrator.rpc("criar_premio", { _company_id: store(index), _name: `Prêmio ${i}`, _cost_reais: 2, _cost_points: 40 });
        if (index === 0 && i === 3) expect(result.error?.message).toMatch(/até 3 prêmios ativos.*Premium/);
        else expect(result.error).toBeNull();
      }
    }
  });
  it("dono não pode alterar o plano pela RPC de administração", async () => {
    const result = await owner.rpc("admin_editar_empresa", { _id: store(0), _name: "Plano teste", _slug: `plans-${tag}-basic`, _plan: "premium", _monthly_fee: 147, _city: "", _logo_url: "", _active: true, _address: "" });
    expect(result.error?.message).toMatch(/Somente o admin/);
  });
});
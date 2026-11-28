import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const service = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const live = process.env["VOLTEI_ACTION_POINTS_LIVE"] === "1" && !!(url && key && service);
function connection(apiKey: string | undefined) {
  if (!url || !apiKey) throw new Error("Ambiente de testes incompleto");
  return createClient(url, apiKey, { auth: { persistSession: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (apiKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${apiKey}`) headers.delete("Authorization");
    headers.set("apikey", apiKey);
    return fetch(input, { ...init, headers });
  } } });
}

describe.skipIf(!live)("pontos configurados por loja", () => {
  let admin: SupabaseClient;
  const users: string[] = [], stores: string[] = [];
  const tag = crypto.randomUUID().slice(0, 8);
  type Account = { id: string; client: SupabaseClient };
  const owners: Account[] = [];
  let customer: Account, referrer: Account, cashier: Account;
  const configs = [
    { _photo: 17, _survey: 23, _referral: 61, _rate: 2 },
    { _photo: 43, _survey: 7, _referral: 89, _rate: 3 },
    { _photo: 0, _survey: 0, _referral: 0, _rate: 0 },
  ];
  function store(index: number) {
    const id = stores[index];
    if (!id) throw new Error("Loja ausente");
    return id;
  }
  async function user(role?: "dono" | "funcionario", companyId?: string): Promise<Account> {
    const email = `action-${tag}-${users.length}@voltei.app`, password = crypto.randomUUID();
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error || !created.data.user) throw created.error ?? new Error("Conta ausente");
    const id = created.data.user.id;
    users.push(id);
    if (role && companyId) {
      const result = await admin.from("user_roles").upsert({ user_id: id, role, company_id: companyId }, { onConflict: "user_id" });
      if (result.error) throw result.error;
    }
    const client = connection(key);
    const signed = await client.auth.signInWithPassword({ email, password });
    if (signed.error) throw signed.error;
    return { id, client };
  }
  async function save(index: number, overrides: Record<string, unknown> = {}) {
    const owner = owners[index], config = configs[index];
    if (!owner || !config) throw new Error("Configuração ausente");
    return owner.client.rpc("salvar_pontos_acoes", { _company_id: store(index), ...config, _url: "", ...overrides });
  }
  async function balance(id: string, index: number) {
    const result = await admin.from("memberships").select("points_balance").eq("company_id", store(index)).eq("customer_id", id).single();
    if (result.error) throw result.error;
    return result.data.points_balance;
  }
  beforeAll(async () => {
    admin = connection(service);
    for (let i = 0; i < 3; i++) {
      const created = await admin.from("companies").insert({ name: `Pontos teste ${tag}-${i}`, slug: `pontos-${tag}-${i}`, plan: "premium" }).select("id").single();
      if (created.error || !created.data) throw created.error ?? new Error("Loja ausente");
      stores.push(created.data.id);
      owners.push(await user("dono", created.data.id));
      expect((await save(i)).error).toBeNull();
    }
    customer = await user(); referrer = await user(); cashier = await user("funcionario", store(0));
    for (const id of stores) expect((await customer.client.rpc("participar_clube", { _company_id: id })).error).toBeNull();
  }, 60000);
  afterAll(async () => {
    if (!admin) return;
    for (const id of stores) {
      for (const table of ["referrals", "photo_submissions", "satisfaction_responses", "transactions", "memberships"]) {
        const result = await admin.from(table).delete().eq("company_id", id);
        if (result.error) throw result.error;
      }
    }
    for (const id of users) {
      for (const table of ["referrals", "photo_submissions", "satisfaction_responses", "transactions", "memberships"]) {
        await admin.from(table).delete().eq(table === "referrals" ? "referred_id" : "customer_id", id);
      }
      await admin.from("user_roles").delete().eq("user_id", id);
      const removed = await admin.auth.admin.deleteUser(id);
      if (removed.error) throw removed.error;
    }
    for (const id of stores) await admin.from("companies").delete().eq("id", id);
  }, 60000);

  it("persiste valores diferentes e zero sem alterar outra loja", async () => {
    for (let i = 0; i < 3; i++) {
      const { data, error } = await admin.from("companies").select("points_photo,google_review_points,referral_points,points_per_real").eq("id", store(i)).single();
      const config = configs[i];
      if (!config) throw new Error("Configuração ausente");
      expect(error).toBeNull();
      expect(data).toEqual({ points_photo: config._photo, google_review_points: config._survey, referral_points: config._referral, points_per_real: config._rate });
    }
  });
  it("recusa valores negativos ou fracionários sem salvar parcialmente", async () => {
    for (const action of ["_photo", "_survey", "_referral"]) {
      expect((await save(0, { [action]: -1 })).error).not.toBeNull();
      expect((await save(0, { [action]: 1.5 })).error).not.toBeNull();
    }
    expect((await save(0, { _rate: -1 })).error).not.toBeNull();
    const { data } = await admin.from("companies").select("points_photo,google_review_points,referral_points").eq("id", store(0)).single();
    expect(data).toEqual({ points_photo: 17, google_review_points: 23, referral_points: 61 });
  });
  it("cliente, caixa e dono de outra loja não podem configurar", async () => {
    const args = { _company_id: store(0), _photo: 99, _survey: 99, _referral: 99, _rate: 1, _url: "" };
    for (const account of [customer, cashier, owners[1]]) {
      if (!account) throw new Error("Conta ausente");
      expect((await account.client.rpc("salvar_pontos_acoes", args)).error?.message).toMatch(/permissão/);
    }
  });
  for (const index of [0, 1, 2]) {
    it(`pesquisa da loja ${index} credita o valor configurado para qualquer nota, inclusive zero`, async () => {
      const config = configs[index];
      if (!config) throw new Error("Configuração ausente");
      expect((await customer.client.rpc("responder_pesquisa", { _company_id: store(index), _rating: index + 1 })).error).toBeNull();
      expect(await balance(customer.id, index)).toBe(config._survey);
      const { data } = await admin.from("transactions").select("type,points").eq("customer_id", customer.id).eq("company_id", store(index));
      expect(data).toEqual([{ type: "pesquisa", points: config._survey }]);
      expect((await customer.client.rpc("responder_pesquisa", { _company_id: store(index), _rating: 5 })).error?.message).toMatch(/já respondeu/);
    });
    it(`foto da loja ${index} usa a regra atual, sem permitir uma segunda aprovação`, async () => {
      const config = configs[index], owner = owners[index];
      if (!config || !owner) throw new Error("Configuração ausente");
      const { data, error } = await admin.from("photo_submissions").insert({ company_id: store(index), customer_id: customer.id, image_path: `${store(index)}/${customer.id}/teste.png` }).select("id").single();
      if (error || !data) throw error ?? new Error("Foto ausente");
      expect((await owner.client.rpc("aprovar_foto", { _submission_id: data.id })).error).toBeNull();
      expect(await balance(customer.id, index)).toBe(config._survey + config._photo);
      const { data: hist } = await admin.from("transactions").select("points").eq("type", "foto").eq("customer_id", customer.id).eq("company_id", store(index));
      expect(hist).toEqual([{ points: config._photo }]);
      expect((await owner.client.rpc("aprovar_foto", { _submission_id: data.id })).error?.message).toMatch(/já foi analisado/);
    });
    it(`indicação da loja ${index} usa seu bônus na primeira compra global e não repete em outra loja`, async () => {
      const config = configs[index], owner = owners[index], other = owners[(index + 1) % 3];
      if (!config || !owner || !other) throw new Error("Configuração ausente");
      const invited = await user();
      const code = await referrer.client.rpc("meu_codigo_indicacao", {});
      expect(code.error).toBeNull();
      expect((await invited.client.rpc("aceitar_indicacao", { _code: code.data })).error).toBeNull();
      for (const id of stores) expect((await invited.client.rpc("participar_clube", { _company_id: id })).error).toBeNull();
      const before = await admin.from("memberships").select("points_balance").eq("company_id", store(index)).eq("customer_id", referrer.id).maybeSingle();
      expect((await owner.client.rpc("lancar_compra", { _company_id: store(index), _customer_id: invited.id, _valor_em_reais: 10 })).error).toBeNull();
      expect(await balance(invited.id, index)).toBe(10 * config._rate);
      expect(await balance(referrer.id, index)).toBe((before.data?.points_balance ?? 0) + config._referral);
      const { data: referral } = await admin.from("referrals").select("status,points_awarded,company_id").eq("referred_id", invited.id).single();
      expect(referral).toEqual({ status: "concluida", points_awarded: config._referral, company_id: store(index) });
      const hist = await admin.from("transactions").select("points").eq("customer_id", referrer.id).eq("company_id", store(index)).eq("type", "indicacao");
      expect(hist.data).toEqual([{ points: config._referral }]);
      expect((await other.client.rpc("lancar_compra", { _company_id: store((index + 1) % 3), _customer_id: invited.id, _valor_em_reais: 10 })).error).toBeNull();
      expect(await balance(referrer.id, index)).toBe((before.data?.points_balance ?? 0) + config._referral);
    }, 20000);
  }
  it("plano Básico permite indicação e compra, mas bloqueia alterações e créditos Premium", async () => {
    expect((await admin.from("companies").update({ plan: "basic" }).eq("id", store(2))).error).toBeNull();
    expect((await save(2, { _referral: 19, _rate: 1 })).error).toBeNull();
    expect((await save(2, { _photo: 1 })).error?.message).toMatch(/Premium/);
    expect((await save(2, { _survey: 1 })).error?.message).toMatch(/Premium/);
    const fresh = await user();
    expect((await fresh.client.rpc("participar_clube", { _company_id: store(2) })).error).toBeNull();
    expect((await fresh.client.rpc("responder_pesquisa", { _company_id: store(2), _rating: 5 })).error?.message).toMatch(/Premium/);
    const photo = await admin.from("photo_submissions").insert({ company_id: store(2), customer_id: fresh.id, image_path: "teste.png" });
    expect(photo.error?.message).toMatch(/Premium/);
  });
});
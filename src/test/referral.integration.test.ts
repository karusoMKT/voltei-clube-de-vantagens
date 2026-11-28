import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Opt-in: dados temporários e credenciais somente do ambiente; nenhum segredo em fonte.
const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
const anon = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
const service = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const live = process.env["VOLTEI_REFERRAL_LIVE"] === "1" && !!(url && anon && service);

function client(key: string | undefined) {
  if (!url || !key) throw new Error("Ambiente de testes incompleto");
  return createClient(url, key, { auth: { persistSession: false }, global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    },
  } });
}

describe.skipIf(!live)("indicação universal paga na primeira compra global", () => {
  let admin: SupabaseClient;
  const tag = Date.now().toString().slice(-7);
  const ids: string[] = [], companies: string[] = [], cashiers: SupabaseClient[] = [];
  let referrer: SupabaseClient, invitee: SupabaseClient, other: SupabaseClient;
  let referrerId = "", inviteeId = "", code = "", otherCode = "";

  async function user(suffix: string, companyId?: string) {
    const email = `7390${tag}${suffix}@voltei.app`;
    const password = crypto.randomUUID();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("Usuário não criado");
    ids.push(data.user.id);
    if (companyId) {
      const result = await admin.from("user_roles").upsert({ user_id: data.user.id, role: "funcionario", company_id: companyId }, { onConflict: "user_id" });
      if (result.error) throw result.error;
    }
    const c = client(anon);
    const s = await c.auth.signInWithPassword({ email, password });
    if (s.error) throw s.error;
    return { c, id: data.user.id };
  }
  const company = (index: number) => {
    const id = companies[index];
    if (!id) throw new Error("Loja não criada");
    return id;
  };
  async function balance(id: string, index: number) {
    const { data, error } = await admin.from("memberships").select("points_balance").eq("company_id", company(index)).eq("customer_id", id).maybeSingle();
    if (error) throw error;
    return data?.points_balance ?? 0;
  }
  const buy = (index: number, value = 10) => {
    const cashier = cashiers[index];
    if (!cashier) throw new Error("Caixa não criado");
    return cashier.rpc("lancar_compra", { _company_id: company(index), _customer_id: inviteeId, _valor_em_reais: value });
  };
  beforeAll(async () => {
    admin = client(service);
    for (let i = 0; i < 2; i++) {
      const { data, error } = await admin.from("companies").insert({ name: `Teste universal ${tag}-${i}`, slug: `teste-univ-${tag}-${i}`, referral_points: i === 0 ? 50 : 80 }).select("id").single();
      if (error || !data) throw error ?? new Error("Loja não criada");
      companies.push(data.id);
      cashiers.push((await user(`${i + 1}`, data.id)).c);
    }
    ({ c: referrer, id: referrerId } = await user("3"));
    ({ c: invitee, id: inviteeId } = await user("4"));
    ({ c: other } = await user("5"));
    expect((await referrer.rpc("participar_clube", { _company_id: company(1) })).error).toBeNull();
    for (const id of companies) expect((await invitee.rpc("participar_clube", { _company_id: id })).error).toBeNull();
    const result = await referrer.rpc("meu_codigo_indicacao", {});
    if (result.error) throw result.error;
    code = result.data;
    otherCode = (await other.rpc("meu_codigo_indicacao", {})).data;
  }, 60000);
  afterAll(async () => {
    if (!admin) return;
    for (const id of ids) {
      await admin.from("referrals").delete().eq("referred_id", id);
      await admin.from("transactions").delete().eq("customer_id", id);
      await admin.from("memberships").delete().eq("customer_id", id);
      await admin.from("user_roles").delete().eq("user_id", id);
      await admin.auth.admin.deleteUser(id);
    }
    for (const id of companies) await admin.from("companies").delete().eq("id", id);
  }, 60000);

  it("trocar de empresa mantém exatamente o código único do cliente", async () => {
    const first = await referrer.rpc("meu_codigo_indicacao", { _company_id: company(0) });
    const second = await referrer.rpc("meu_codigo_indicacao", { _company_id: company(1) });
    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(first.data).toBe(code);
    expect(second.data).toBe(code);
    const { data } = await admin.from("customer_invite_codes").select("code").eq("customer_id", referrerId);
    expect(data).toEqual([{ code }]);
  });
  it("bloqueia autoindicação", async () => {
    expect((await referrer.rpc("aceitar_indicacao", { _code: code })).error?.message).toMatch(/próprio convite/);
  });
  it("código universal não pode ser alterado nem por uma edição privilegiada", async () => {
    const result = await admin.from("customer_invite_codes").update({ code: otherCode }).eq("customer_id", referrerId);
    expect(result.error?.message).toMatch(/não pode ser alterado/);
    expect((await referrer.rpc("meu_codigo_indicacao", {})).data).toBe(code);
  });
  it("vínculo global é idempotente e não permite trocar o indicador", async () => {
    expect((await invitee.rpc("aceitar_indicacao", { _code: code })).error).toBeNull();
    expect((await invitee.rpc("aceitar_indicacao", { _code: code })).error).toBeNull();
    expect((await invitee.rpc("aceitar_indicacao", { _code: otherCode })).error?.message).toMatch(/outro convite/);
    const { data } = await admin.from("referrals").select("company_id,status").eq("referred_id", inviteeId);
    expect(data).toEqual([{ company_id: null, status: "pendente" }]);
  });
  it("compra inválida não consome o bônus", async () => {
    expect((await buy(0, 0)).error?.message).toMatch(/maior que zero/);
    const { data } = await admin.from("profiles").select("first_purchase_at").eq("id", inviteeId).single();
    expect(data?.first_purchase_at).toBeNull();
  });
  it("primeira compra em qualquer loja credita 50 uma vez e cria a participação do indicador", async () => {
    expect(await balance(referrerId, 0)).toBe(0);
    expect((await buy(0)).error).toBeNull();
    expect(await balance(referrerId, 0)).toBe(50);
    expect(await balance(referrerId, 1)).toBe(0);
    const { data: hist } = await referrer.from("transactions").select("type,points").eq("company_id", company(0)).eq("customer_id", referrerId);
    expect(hist).toEqual([{ type: "indicacao", points: 50 }]);
    const { data: ref } = await admin.from("referrals").select("status,points_awarded,company_id").eq("referred_id", inviteeId).single();
    expect(ref).toEqual({ status: "concluida", points_awarded: 50, company_id: company(0) });
  }, 20000);
  it("segunda compra na mesma loja não paga novamente", async () => {
    await admin.from("transactions").update({ created_at: new Date(Date.now() - 600000).toISOString() }).eq("company_id", company(0)).eq("customer_id", inviteeId);
    expect((await buy(0)).error).toBeNull();
    expect(await balance(referrerId, 0)).toBe(50);
  });
  it("primeira compra em outra loja também não paga o bônus de 80", async () => {
    expect((await buy(1)).error).toBeNull();
    expect(await balance(referrerId, 0)).toBe(50);
    expect(await balance(referrerId, 1)).toBe(0);
    const { data } = await admin.from("transactions").select("type,points").eq("customer_id", referrerId).eq("type", "indicacao");
    expect(data).toEqual([{ type: "indicacao", points: 50 }]);
    expect((await invitee.rpc("aceitar_indicacao", { _code: code })).error?.message).toMatch(/ainda não comprou no Voltei/);
  });
  it("cliente não pode apagar o marcador global de primeira compra", async () => {
    const { data: before } = await admin.from("profiles").select("first_purchase_at").eq("id", inviteeId).single();
    expect(before?.first_purchase_at).toBeTruthy();
    await invitee.from("profiles").update({ first_purchase_at: null }).eq("id", inviteeId);
    const { data: after } = await admin.from("profiles").select("first_purchase_at").eq("id", inviteeId).single();
    expect(after?.first_purchase_at).toBe(before?.first_purchase_at);
  });
  it("remover o histórico de compras não libera reuso do convite", async () => {
    expect((await admin.from("transactions").delete().eq("customer_id", inviteeId)).error).toBeNull();
    expect((await invitee.rpc("aceitar_indicacao", { _code: code })).error?.message).toMatch(/ainda não comprou no Voltei/);
  });
  it("compras simultâneas em lojas diferentes pagam uma única indicação", async () => {
    const fresh = await user("6");
    for (const id of companies) expect((await fresh.c.rpc("participar_clube", { _company_id: id })).error).toBeNull();
    expect((await fresh.c.rpc("aceitar_indicacao", { _code: code })).error).toBeNull();
    const purchases = await Promise.all(cashiers.map((cashier, index) => cashier.rpc("lancar_compra", {
      _company_id: company(index), _customer_id: fresh.id, _valor_em_reais: 10,
    })));
    expect(purchases.map((p) => p.error)).toEqual([null, null]);
    const { data: completed } = await admin.from("referrals").select("company_id,points_awarded").eq("referred_id", fresh.id).single();
    expect(completed?.points_awarded).toBe(completed?.company_id === company(0) ? 50 : 80);
    const { data: payouts } = await admin.from("transactions").select("company_id,points").eq("customer_id", referrerId).eq("type", "indicacao");
    expect(payouts).toHaveLength(2); // uma pelo primeiro convidado, uma pelo novo convidado concorrente
    expect(payouts?.filter((p) => p.company_id === company(1)).reduce((sum, p) => sum + p.points, 0)).toBe(completed?.company_id === company(1) ? 80 : 0);
  }, 20000);
});

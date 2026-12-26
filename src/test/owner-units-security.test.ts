import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const sql = readFileSync("supabase/migrations/20261226133945_0cda8bd1-90b0-46b4-9122-02db0d8e7b10.sql", "utf8").toLowerCase();
const grants = readFileSync("supabase/migrations/20261226134540_72b39cb2-f34a-4e3f-80ae-73bba8c28bef.sql", "utf8").toLowerCase();
describe("segurança dos vínculos multi-unidade", () => {
  it("migra cada dono existente e impede vínculo duplicado", () => {
    expect(sql).toContain("primary key (user_id, company_id)");
    expect(sql).toContain("select user_id,company_id from public.user_roles where role='dono' and company_id is not null on conflict do nothing");
  });
  it("autoriza somente dono vinculado e mantém funcionário na empresa do cargo", () => {
    expect(sql).toContain("r.role='dono' where o.user_id=auth.uid() and o.company_id=_company");
    expect(sql).toContain("role='funcionario' and company_id=_company");
  });
  it("vínculo é exclusivo do administrador e aceita somente perfil de dono", () => {
    expect(sql).toContain("if not private.is_admin() then raise exception");
    expect(sql).toContain("where user_id=_user_id and role='dono' for update");
    expect(sql).toContain("public.admin_vincular_dono(uuid,uuid) from public,anon");
    expect(grants).toContain("revoke all on table public.company_owners from anon, authenticated");
    expect(grants).toContain("grant select on table public.company_owners to authenticated");
  });
  it("excluir uma loja reassocia o cargo às unidades restantes", () => {
    expect(sql).toContain("where o.user_id=r.user_id order by o.created_at,o.company_id limit 1");
    expect(sql).not.toContain("delete from public.user_roles where company_id=_id and role=''dono''");
  });
});

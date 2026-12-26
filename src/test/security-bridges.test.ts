import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "supabase/migrations/20261226131131_e691ab67-2130-4a8d-baf4-84a8d0ab2dab.sql",
  "utf8",
);
const moves = [...migration.matchAll(/alter function public\.(\w+)\(([^;]*)\) set schema private;/g)];

describe("protected database bridges", () => {
  it("moves all 39 privileged entry points without replacing their protected bodies", () => {
    expect(moves).toHaveLength(39);
    expect(migration).not.toMatch(/security definer/i);
    expect(migration).not.toMatch(/drop (function|policy|table)|grant .* on (table|all tables)/i);
  });

  it.each(moves.map((m) => [m[1]!, m[2]!] as const))(
    "%s preserves its public signature, delegates once and excludes visitors",
    (name, signature) => {
      const body = migration.match(new RegExp(`create function public\\.${name}\\([^;]+?as \\$w\\$ ([^;]+); \\$w\\$;`))?.[0];
      expect(body).toBeDefined();
      expect(body).toContain("security invoker set search_path to ''");
      expect(body).toContain(`private.${name}(`);
      expect(body?.match(/private\./g)).toHaveLength(1);
      expect(migration).toContain(`revoke all on function public.${name}(${signature}) from public, anon;`);
      expect(migration).toContain(`grant execute on function public.${name}(${signature}) to authenticated, service_role;`);
    },
  );

  it("explicitly denies direct access to internal milestones", () => {
    expect(migration).toContain('create policy "sem acesso direto aos marcos" on public.notification_milestones');
    expect(migration).toContain("for all to authenticated using (false) with check (false)");
  });
});

const url = process.env["VOLTEI_TEST_URL"];
const key = process.env["VOLTEI_TEST_KEY"];
describe.skipIf(!url || !key)("live anonymous bridge access", () => {
  for (const [name, args] of [
    ["is_admin", {}],
    ["lancar_compra", { _company_id: "00000000-0000-4000-8000-000000000099", _customer_id: "00000000-0000-4000-8000-000000000098", _valor_em_reais: 10 }],
  ] as const) {
    it(`visitors cannot invoke ${name}`, async () => {
      const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { apikey: key!, "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
      expect(response.status).toBe(401);
    });
  }
  it("the private schema is not exposed through the data API", async () => {
    const response = await fetch(`${url}/rest/v1/rpc/is_admin`, {
      method: "POST",
      headers: { apikey: key!, "Content-Type": "application/json", "Content-Profile": "private" },
      body: "{}",
    });
    expect(response.status).toBe(406);
    expect((await response.json()).code).toBe("PGRST106");
  });
});
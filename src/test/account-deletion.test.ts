import { describe, expect, it } from "vitest";
import { anonymizedProfile, canSelfDelete, deletedEmail } from "@/lib/account-deletion";

describe("exclusão de perfil do cliente", () => {
  it("só cliente pode se excluir", () => {
    expect(canSelfDelete("cliente")).toBe(true);
    expect(canSelfDelete(null)).toBe(true);
    for (const r of ["funcionario", "dono", "admin"]) expect(canSelfDelete(r)).toBe(false);
  });
  it("apaga dados pessoais e libera o login", () => {
    expect(anonymizedProfile()).toMatchObject({ phone: null, instagram: null, city: null });
    expect(deletedEmail("abc")).not.toMatch(/^\d+@voltei\.app$/);
  });
});

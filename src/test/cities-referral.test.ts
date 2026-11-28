import { describe, expect, it } from "vitest";
import { cityOptions, storesInCity } from "@/lib/cities";
import { inviteLink, inviteQueryKey, normalizeRefCode } from "@/lib/referral";

describe("cidades", () => {
  it("opções incluem Ilhéus, Itabuna, Itacaré e cidades das lojas, sem duplicar acento", () => {
    expect(cityOptions(["Ilheus", "Uruçuca", null])).toEqual(["Ilhéus", "Itabuna", "Itacaré", "Uruçuca"]);
  });
  it("vitrine mostra só lojas da cidade escolhida", () => {
    const stores = [{ id: "a", city: "Ilhéus" }, { id: "b", city: "Itabuna" }, { id: "c", city: null }];
    expect(storesInCity(stores, "ilheus").map((s) => s.id)).toEqual(["a"]);
    expect(storesInCity(stores, "Itacaré")).toEqual([]);
  });
});

describe("convite", () => {
  it("código válido tem 8 letras/números", () => {
    expect(normalizeRefCode(" ab12cd34 ")).toBe("AB12CD34");
    expect(normalizeRefCode("123")).toBeNull();
  });
  it("link universal não depende do slug de uma loja", () => {
    expect(inviteLink("https://voltei.app", "AB12CD34")).toBe("https://voltei.app/entrar?ref=AB12CD34");
  });
  it("cache do convite depende apenas do cliente, não da empresa selecionada", () => {
    expect(inviteQueryKey("cliente-a")).toEqual(["cliente", "convite", "cliente-a"]);
    expect(inviteQueryKey("cliente-b")).not.toEqual(inviteQueryKey("cliente-a"));
  });
});

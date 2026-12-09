import { describe, expect, it } from "vitest";
import { actionSettingsSchema, satisfactionEnabled, satisfactionResponseSchema, satisfactionSettingsSchema, googleUrlSchema, showGoogleInvitation } from "@/lib/satisfaction";
const companyId = "00000000-0000-4000-8000-000000000001";
describe("pesquisa Premium", () => {
  it("uses the requested default of 30 points", () => expect(satisfactionSettingsSchema.parse({ companyId, url: "" }).points).toBe(30));
  it("defaults action points to photo 30, survey 30 and referral 50", () => {
    expect(actionSettingsSchema.parse({ companyId, url: "", rate: 1 })).toEqual({ companyId, url: "", rate: 1, photo: 30, survey: 30, referral: 50, instagram: "" });
  });
  it("normalizes the store Instagram and keeps it optional", () => {
    expect(actionSettingsSchema.parse({ companyId, url: "", rate: 1, instagram: "  @@Sorveteria.Modelo " }).instagram).toBe("@sorveteria.modelo");
    expect(actionSettingsSchema.parse({ companyId, url: "", rate: 1, instagram: "" }).instagram).toBe("");
    for (const value of ["sorveteria!", "@sorveteria modelo", "@a".repeat(31)]) expect(actionSettingsSchema.safeParse({ companyId, url: "", rate: 1, instagram: value }).success).toBe(false);
  });
  for (const action of ["photo", "survey", "referral"] as const) {
    it(`${action} accepts zero and rejects negative or fractional points`, () => {
      const input = { companyId, url: "", rate: 1, [action]: 0 };
      expect(actionSettingsSchema.parse(input)[action]).toBe(0);
      for (const value of [-1, 1.5, Infinity]) expect(actionSettingsSchema.safeParse({ ...input, [action]: value }).success).toBe(false);
    });
  }
  it("only enables active Premium stores", () => { expect(satisfactionEnabled("premium",true)).toBe(true); expect(satisfactionEnabled("pro",true)).toBe(false); expect(satisfactionEnabled("basic",true)).toBe(false); expect(satisfactionEnabled("premium",false)).toBe(false); });
  it("accepts every score from 1 to 5", () => { for (const rating of [1,2,3,4,5]) expect(satisfactionResponseSchema.safeParse({ companyId, rating }).success).toBe(true); expect(satisfactionResponseSchema.safeParse({ companyId, rating: 0 }).success).toBe(false); expect(satisfactionResponseSchema.safeParse({ companyId, rating: 6 }).success).toBe(false); });
  it("accepts Google links but rejects unsafe or lookalike hosts", () => { expect(googleUrlSchema.safeParse("https://g.page/r/example/review").success).toBe(true); for (const url of ["javascript:alert(1)", "https://google.com.evil.test", "https://google.com@evil.test"]) expect(googleUrlSchema.safeParse(url).success).toBe(false); });
  it("keeps Google optional after any submitted score", () => { expect(showGoogleInvitation(true,"https://g.page/r/example/review")).toBe(true); expect(showGoogleInvitation(false,"https://g.page/r/example/review")).toBe(false); expect(showGoogleInvitation(true,null)).toBe(false); });
});

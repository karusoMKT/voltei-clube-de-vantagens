import { describe, expect, it } from "vitest";
import { COMPANY_INTENT_MESSAGE, VOLTEI_WHATSAPP, volteiWhatsappLink } from "@/lib/contact";

describe("link de captação de empresas no WhatsApp", () => {
  it("monta wa.me com o número configurado em formato internacional", () => {
    const link = volteiWhatsappLink();
    expect(link).not.toBeNull();
    expect(VOLTEI_WHATSAPP).toBe("73991955946");
    expect(link!.startsWith("https://wa.me/5573991955946?text=")).toBe(true);
  });

  it("traz a mensagem pré-preenchida codificada em URL", () => {
    const link = volteiWhatsappLink()!;
    const text = new URL(link).searchParams.get("text");
    expect(text).toBe(COMPANY_INTENT_MESSAGE);
    expect(text).toContain("cadastrar uma empresa no clube");
  });

  it("aceita número já em formato internacional", () => {
    expect(volteiWhatsappLink("Oi", "5573998642732")).toBe(`https://wa.me/5573998642732?text=Oi`);
  });

  it("não gera link quando o número configurado é inválido", () => {
    expect(volteiWhatsappLink("Oi", "123")).toBeNull();
    expect(volteiWhatsappLink("Oi", "")).toBeNull();
    expect(volteiWhatsappLink("Oi", "7399864273212345")).toBeNull();
  });
});

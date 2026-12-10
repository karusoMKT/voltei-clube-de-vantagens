/** WhatsApp comercial do Voltei — mude aqui para atualizar todos os links do app. */
export const VOLTEI_WHATSAPP = "73998642732";

/** Mensagem pré-preenchida para quem quer cadastrar a própria empresa no clube. */
export const COMPANY_INTENT_MESSAGE = "Olá! Vi o Voltei e tenho interesse em cadastrar uma empresa no clube.";

/** Link wa.me com mensagem codificada; null se o número configurado for inválido. */
export function volteiWhatsappLink(message: string = COMPANY_INTENT_MESSAGE, number: string = VOLTEI_WHATSAPP) {
  const digits = number.replace(/\D/g, "");
  if (!/^\d{10,13}$/.test(digits)) return null;
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

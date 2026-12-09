import { z } from "zod";
import { rateSchema } from "./company-panels";
import { normalizeInstagram } from "./cadastro";
export const actionPointsSchema = z.coerce.number().finite().int("Use pontos inteiros.").min(0, "Os pontos não podem ser negativos.").max(2147483647, "Quantidade de pontos muito alta.");
export const googleUrlSchema = z.string().trim().max(2048).refine((value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && /^(g\.page|maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)?google\.(com|com\.br))$/.test(url.hostname);
  } catch { return false; }
}, "Digite um link HTTPS válido do Google.");
export const satisfactionSettingsSchema = z.object({ companyId: z.string().uuid(), url: googleUrlSchema, points: actionPointsSchema.default(30) });
export const companyInstagramSchema = z
  .string()
  .transform(normalizeInstagram)
  .refine((v) => v === "" || /^@[a-z0-9._]{1,30}$/.test(v), "Digite o @ do Instagram da loja, só letras, números, ponto ou _.");
export const actionSettingsSchema = z.object({
  companyId: z.string().uuid(), url: googleUrlSchema,
  photo: actionPointsSchema.default(30), survey: actionPointsSchema.default(30), referral: actionPointsSchema.default(50),
  rate: z.coerce.number().pipe(rateSchema),
  instagram: companyInstagramSchema.default(""),
});
export const satisfactionResponseSchema = z.object({ companyId: z.string().uuid(), rating: z.number().int().min(1).max(5) });
export const satisfactionEnabled = (plan: string, active: boolean) => plan === "premium" && active;
// Google invitations must never be gated by satisfaction score.
export const showGoogleInvitation = (submitted: boolean, url: string | null) => submitted && !!url;

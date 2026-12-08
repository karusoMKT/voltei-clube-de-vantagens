/** Regras puras da exclusão de perfil do cliente (testáveis sem Supabase). */
export const DELETED_NAME = "Cliente removido";

/** Só quem é apenas cliente pode apagar o próprio perfil; equipe e admin não. */
export function canSelfDelete(role: string | null | undefined): boolean {
  return !role || role === "cliente";
}

/** E-mail de login inutilizável, para liberar o WhatsApp e impedir novo acesso. */
export function deletedEmail(userId: string): string {
  return `removido-${userId}@removido.voltei.app`;
}

/** Dados pessoais apagados; o id fica para não quebrar histórico. */
export function anonymizedProfile() {
  return { full_name: DELETED_NAME, phone: null, instagram: null, city: null };
}

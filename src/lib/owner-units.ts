import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export type OwnerUnit = { id: string; name: string; city: string | null; logo_url: string | null; plan: string };
export const ownerLinkSchema = z.object({ userId: z.string().uuid(), companyId: z.string().uuid() });
export const unitStorageKey = (userId: string) => `voltei-owner-unit:${userId}`;
const selected = new Map<string, string>();

/** Stored IDs are preferences, never proof of access. */
export function resolveOwnerUnit(units: readonly OwnerUnit[], requested: string | null, legacy: string | null = null) {
  return units.find((u) => u.id === requested) ?? units.find((u) => u.id === legacy) ?? units[0] ?? null;
}
export function rememberOwnerUnit(userId: string, unitId: string) {
  selected.set(userId, unitId);
  try { window.localStorage.setItem(unitStorageKey(userId), unitId); } catch { /* memory fallback */ }
}
export async function loadOwnerUnits(userId: string, legacy: string | null) {
  const { data, error } = await supabase.from("company_owners").select("companies(id,name,city,logo_url,plan)").eq("user_id", userId).order("created_at");
  if (error) throw new Error("Não conseguimos conferir suas unidades. Tente novamente.");
  const units = (data ?? []).flatMap((row) => row.companies ? [row.companies] : []);
  let requested = selected.get(userId) ?? null;
  try { requested = window.localStorage.getItem(unitStorageKey(userId)) ?? requested; } catch { /* no storage */ }
  const active = resolveOwnerUnit(units, requested, legacy);
  return { units, active };
}

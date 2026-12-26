import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loading } from "@/components/Empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { rememberOwnerUnit, type OwnerUnit } from "@/lib/owner-units";

type BusinessContext = { activeBusinessId: string; units: OwnerUnit[]; selectUnit: (id: string) => Promise<void> };
const OwnerBusinessContext = createContext<BusinessContext | null>(null);
export function useOwnerBusiness() {
  const value = useContext(OwnerBusinessContext);
  if (!value) throw new Error("Seleção de unidade indisponível.");
  return value;
}
export function OwnerBusinessProvider({ userId, activeBusinessId, units, children }: {
  userId: string; activeBusinessId: string; units: OwnerUnit[]; children: ReactNode;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [switching, setSwitching] = useState(false);
  async function selectUnit(id: string) {
    if (switching || id === activeBusinessId || !units.some((u) => u.id === id)) return;
    setSwitching(true);
    rememberOwnerUnit(userId, id);
    try {
      await qc.cancelQueries({ queryKey: ["empresa"] });
      await qc.invalidateQueries({ queryKey: ["empresa"], refetchType: "none" });
      await router.invalidate();
    } catch {
      rememberOwnerUnit(userId, activeBusinessId);
      toast.error("Não conseguimos trocar de unidade. Tente novamente.");
    } finally { setSwitching(false); }
  }
  return <OwnerBusinessContext.Provider value={{ activeBusinessId, units, selectUnit }}>
    {switching ? <div className="mx-auto max-w-md p-6" role="status"><Loading />Trocando unidade…</div> : children}
  </OwnerBusinessContext.Provider>;
}
export function OwnerUnitSelector() {
  const { activeBusinessId, units, selectUnit } = useOwnerBusiness();
  if (units.length < 2) return null;
  return <div className="px-5 pt-3">
    <Select value={activeBusinessId} onValueChange={(id) => void selectUnit(id)}>
      <SelectTrigger aria-label="Selecionar unidade" className="h-12 rounded-2xl bg-card font-bold"><SelectValue /></SelectTrigger>
      <SelectContent className="rounded-2xl bg-card">
        {units.map((u) => <SelectItem key={u.id} value={u.id} className="min-h-11">{u.name}{u.city ? ` · ${u.city}` : ""}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>;
}

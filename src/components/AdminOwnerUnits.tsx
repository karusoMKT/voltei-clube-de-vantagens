import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { searchOwners, linkOwner } from "@/lib/admin.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function OwnerSearch({ selectedId, onSelect }: { selectedId: string; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const search = useServerFn(searchOwners);
  const { data = [], isPending, error } = useQuery({ queryKey: ["admin", "owners", query], queryFn: () => search({ data: { query } }) });
  return <div className="space-y-2">
    <Input aria-label="Buscar dono por nome ou e-mail" placeholder="Nome, e-mail ou WhatsApp do dono" value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 rounded-2xl" />
    {isPending ? <p role="status">Buscando donos…</p> : error ? <p role="alert">{error.message}</p> : !data.length ? <p className="text-sm text-muted-foreground">Nenhum dono encontrado.</p> :
      <div className="max-h-60 space-y-2 overflow-y-auto">{data.map((o) => <Button key={o.user_id} type="button" variant={selectedId === o.user_id ? "secondary" : "outline"} aria-pressed={selectedId === o.user_id} onClick={() => onSelect(o.user_id)} className="h-auto w-full flex-col items-start whitespace-normal rounded-2xl p-3 text-left">
        <span>{o.full_name || "Dono"} · {o.unit_count} {o.unit_count === 1 ? "unidade" : "unidades"}</span>
        <span className="break-all text-xs text-muted-foreground">{o.phone || o.email}</span>
      </Button>)}</div>}
  </div>;
}
function useOwnerLink(onClose: () => void) {
  const link = useServerFn(linkOwner);
  const qc = useQueryClient();
  return useMutation({ mutationFn: (input: { userId: string; companyId: string }) => link({ data: input }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin"] }); toast.success("Unidade vinculada ao dono!"); onClose(); }, onError: (e) => toast.error(e.message) });
}
export function LinkExistingOwner({ companyId, companyName, onClose }: { companyId: string; companyName: string; onClose: () => void }) {
  const [userId, setUserId] = useState("");
  const mutation = useOwnerLink(onClose);
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent className="rounded-3xl"><DialogHeader><DialogTitle>Vincular dono · {companyName}</DialogTitle></DialogHeader>
    <OwnerSearch selectedId={userId} onSelect={setUserId} />
    <p className="text-sm text-muted-foreground">O dono usa o mesmo login. Os clientes e pontos desta unidade permanecem separados.</p>
    <Button disabled={!userId || mutation.isPending} onClick={() => mutation.mutate({ userId, companyId })} className="min-h-12 rounded-2xl">{mutation.isPending ? "Vinculando…" : "Vincular unidade"}</Button>
  </DialogContent></Dialog>;
}
export function AddOwnerUnit({ owner, companies, onClose, onNew }: {
  owner: { userId: string; name: string }; companies: { id: string; name: string; city: string | null; owners: { userId: string }[] }[]; onClose: () => void; onNew: () => void;
}) {
  const mutation = useOwnerLink(onClose);
  const available = companies.filter((c) => !c.owners.some((o) => o.userId === owner.userId));
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent className="rounded-3xl"><DialogHeader><DialogTitle>Adicionar unidade · {owner.name}</DialogTitle></DialogHeader>
    <Button variant="secondary" onClick={onNew} disabled={mutation.isPending} className="min-h-12 rounded-2xl">Cadastrar nova loja para este dono</Button>
    <p className="text-sm text-muted-foreground">Ou vincule uma loja já cadastrada:</p>
    <div className="max-h-60 space-y-2 overflow-y-auto">{available.length ? available.map((c) => <Button key={c.id} variant="outline" className="min-h-12 w-full whitespace-normal rounded-2xl" disabled={mutation.isPending} onClick={() => mutation.mutate({ userId: owner.userId, companyId: c.id })}>{c.name}{c.city ? ` · ${c.city}` : ""}</Button>) : <p>Nenhuma outra loja disponível.</p>}</div>
  </DialogContent></Dialog>;
}

import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/CompanyLogo";
import { BILLING_LABEL, billingType, groupByOwner, type AccountOwner, type AccountUnit } from "@/lib/admin-accounts";
import { brl, planLabel } from "@/lib/plans";

export type AdminCompany = Omit<AccountUnit, "owners"> & { name: string; slug: string; billing_type: string; hasOwner: boolean; owners: (AccountOwner & { unitCount: number })[]; logo_url: string | null; city: string | null; state: string | null; address: string | null };

export function AdminAccounts({ companies, onEdit, onRemove, onAddUnit, onLinkStore, onCreateOwner, onLinkOwner }: {
  companies: AdminCompany[];
  onEdit: (company: AdminCompany) => void;
  onRemove: (company: AdminCompany) => void;
  onAddUnit: (owner: AccountOwner) => void;
  onLinkStore: (owner: AccountOwner) => void;
  onCreateOwner: (company: AdminCompany) => void;
  onLinkOwner: (company: AdminCompany) => void;
}) {
  return <ul className="space-y-4">{groupByOwner(companies).map((account) => {
    const first = account.units[0];
    const title = account.owner?.name ?? "Sem dono";
    return <li key={account.key} aria-label={`Conta de ${title}`} className="overflow-hidden rounded-3xl border border-border bg-card">
      <div className="space-y-3 bg-secondary/60 p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h3 className="break-words text-lg font-extrabold">{title}</h3>
            <p className="text-sm text-muted-foreground">{account.units.length} {account.units.length === 1 ? "unidade" : "unidades"}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-bold text-muted-foreground">Subtotal</p>
            <p className="font-extrabold">{brl(account.subtotal)}/mês</p>
          </div>
        </div>
        {account.owner ? <div className="space-y-1">
          <Button className="min-h-12 w-full rounded-2xl" onClick={() => onAddUnit(account.owner!)}><Plus />Adicionar unidade</Button>
          <Button variant="link" className="h-auto w-full px-0 py-1 text-sm" onClick={() => onLinkStore(account.owner!)}>Vincular loja existente</Button>
        </div> : first ? <div className="space-y-1">
          <Button variant="secondary" className="min-h-12 w-full rounded-2xl" onClick={() => onCreateOwner(first)}><UserPlus />Criar acesso do dono</Button>
          <Button variant="link" className="h-auto w-full px-0 py-1 text-sm" onClick={() => onLinkOwner(first)}>Vincular dono existente</Button>
        </div> : null}
      </div>
      <ul className="divide-y divide-border">{account.units.map((unit) => {
        const type = billingType(unit.billing_type);
        const place = [unit.address, [unit.city, unit.state].filter(Boolean).join("/")].filter(Boolean).join(" · ") || `/${unit.slug}`;
        return <li key={unit.id} aria-label={unit.name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 p-4">
          <CompanyLogo name={unit.name} url={unit.logo_url} />
          <div className="min-w-0 space-y-1">
            <p className="break-words font-extrabold leading-tight">{unit.name}</p>
            <p className="break-words text-sm text-muted-foreground">{place}</p>
            <div className="flex flex-wrap gap-1.5 text-xs font-extrabold">
              <span className={`rounded-full px-2.5 py-1 ${type === "primary" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>{BILLING_LABEL[type]}</span>
              <span className={`rounded-full px-2.5 py-1 ${unit.active ? "bg-accent text-primary" : "bg-muted text-muted-foreground"}`}>{unit.active ? "Ativa" : "Inativa"}</span>
            </div>
            <p className="text-sm"><span className="text-muted-foreground">{type === "primary" ? `Plano ${planLabel(unit.plan)}` : "Taxa de manutenção"} · </span><span className="font-extrabold">{brl(unit.monthly_fee)}/mês</span></p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl" onClick={() => onEdit(unit)} aria-label={`Editar ${unit.name}`}><Pencil /></Button>
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => onRemove(unit)} aria-label={`Excluir ${unit.name}`}><Trash2 /></Button>
          </div>
        </li>;
      })}</ul>
    </li>;
  })}</ul>;
}

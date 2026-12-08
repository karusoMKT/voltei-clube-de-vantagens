import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Tag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { claimPromotion } from "@/lib/promotions.functions";
import { fmtValidade, promoBadge, type PromoBadgeInput } from "@/lib/promotions";

export type StorePromo = PromoBadgeInput & { id: string; company_id: string; company_name: string; title: string; description: string | null; ends_at: string };

export function PromoBadge({ promo }: { promo: PromoBadgeInput }) {
  return <span className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">{promoBadge(promo)}</span>;
}

/** Botão "Quero": gera (ou reabre) o código curto do cliente para mostrar no caixa. */
export function QueroButton({ promo, className }: { promo: StorePromo; className?: string }) {
  const claim = useServerFn(claimPromotion);
  const qc = useQueryClient();
  const [code, setCode] = useState<{ code: string; expires_at: string } | null>(null);
  const m = useMutation({
    mutationFn: () => claim({ data: { id: promo.id } }),
    onSuccess: (r) => { setCode(r); void qc.invalidateQueries({ queryKey: ["cliente"] }); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <Button size="lg" className={className ?? "w-full rounded-2xl"} disabled={m.isPending} onClick={() => m.mutate()}>
        {m.isPending ? "Gerando…" : "Quero"}
      </Button>
      <Dialog open={!!code} onOpenChange={(o) => { if (!o) setCode(null); }}>
        <DialogContent className="max-w-sm rounded-3xl text-center">
          <DialogTitle className="text-xl font-extrabold">{promo.title}</DialogTitle>
          <DialogDescription>Mostre este código no caixa da {promo.company_name}.</DialogDescription>
          <p aria-label="Código da promoção" className="my-2 rounded-3xl bg-secondary py-6 font-mono text-4xl font-extrabold tracking-[0.3em] text-primary">{code?.code}</p>
          <p className="flex items-center justify-center gap-1 text-sm text-muted-foreground"><Tag className="h-4 w-4" />Vale até {code ? fmtValidade(code.expires_at) : ""} · uso único</p>
          <Button variant="outline" size="lg" className="rounded-2xl" onClick={() => setCode(null)}>Fechar</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

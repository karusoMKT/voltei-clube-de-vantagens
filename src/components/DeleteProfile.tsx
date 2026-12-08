import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { deleteMyProfile } from "@/lib/account-deletion.functions";
import { signOutAndLeave } from "@/lib/logout";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function DeleteProfile() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const remove = useServerFn(deleteMyProfile);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function confirmar() {
    setLoading(true);
    try {
      const res = await remove();
      if (!res.ok) { toast.error(res.message); setLoading(false); return; }
      toast.success("Seu perfil foi excluído. Até logo!");
      await signOutAndLeave({ queryClient, navigate });
    } catch {
      toast.error("Não conseguimos excluir seu perfil agora.");
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl border border-destructive/30 bg-card p-4">
      <h2 className="text-base font-extrabold text-destructive">Área de perigo</h2>
      <p className="mt-1 text-sm text-muted-foreground">Apaga seus dados pessoais e seus pontos deixam de ser seus.</p>
      <AlertDialog open={open} onOpenChange={(v) => !loading && setOpen(v)}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" className="mt-3 h-12 w-full rounded-2xl font-bold">Excluir meu perfil</Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Tem certeza que quer apagar seu perfil?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita. Seu nome, WhatsApp e Instagram serão apagados, você perde os pontos de todas as lojas e sai do app na hora.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading} className="h-12 rounded-2xl">Cancelar</AlertDialogCancel>
            <Button variant="destructive" disabled={loading} onClick={confirmar} className="h-12 rounded-2xl font-bold">
              {loading ? "Excluindo..." : "Sim, excluir perfil"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

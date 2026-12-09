import { Link } from "@tanstack/react-router";
import { Camera, CheckCircle2, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { photoSteps } from "@/lib/photo-rules";

/** Card de pontos por foto: passo a passo + envio do print. */
export function PhotoActionCard({ points, instagram, pending }: { points: number; instagram: string | null; pending: boolean }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <p className="flex items-center gap-3 text-lg font-extrabold leading-tight text-foreground">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
          <Camera className="h-5 w-5" />
        </span>
        Poste no Instagram e ganhe <span className="whitespace-nowrap text-primary">+{points} pontos</span>
      </p>
      <ol className="mt-4 space-y-3">
        {photoSteps(instagram).map((step, i) => (
          <li key={step} className="flex items-start gap-3 text-sm font-semibold text-foreground">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream text-sm font-extrabold text-primary">{i + 1}</span>
            <span className="pt-1">{step}</span>
          </li>
        ))}
      </ol>
      {pending ? (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm font-bold text-primary">
          <CheckCircle2 className="h-5 w-5 shrink-0" />Foto enviada, aguardando aprovação.
        </p>
      ) : (
        <Button asChild variant="hero" size="xl" className="mt-4 rounded-2xl">
          <Link to="/cliente/foto"><ImagePlus />Enviar foto (+{points} pontos)</Link>
        </Button>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Uma foto aprovada por dia. Os pontos chegam depois da aprovação da loja.</p>
    </section>
  );
}

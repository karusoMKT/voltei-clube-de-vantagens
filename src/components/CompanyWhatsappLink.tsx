import { ExternalLink, MessageCircle } from "lucide-react";
import { volteiWhatsappLink } from "@/lib/contact";

/**
 * Link discreto de captação de novas empresas pelo WhatsApp.
 * `text` = linha centralizada para a tela de login; `card` = bloco de rodapé para o app do cliente.
 */
export function CompanyWhatsappLink({ variant = "text" }: { variant?: "text" | "card" }) {
  const href = volteiWhatsappLink();
  if (!href) return null;

  if (variant === "text") {
    return (
      <p className="mt-2 text-center">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center gap-2 text-sm text-muted-foreground underline decoration-primary/30 underline-offset-4 transition-colors hover:text-primary"
        >
          <MessageCircle aria-hidden className="h-4 w-4 shrink-0" />
          Tem uma empresa e quer adicionar ao clube? Fale no WhatsApp
        </a>
      </p>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 transition-colors hover:bg-secondary/50"
    >
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cream text-primary">
        <MessageCircle className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base font-extrabold leading-tight text-foreground">Tem uma empresa?</p>
        <p className="mt-1 text-sm text-muted-foreground">Adicione ela ao clube e fale com a gente no WhatsApp.</p>
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-extrabold text-primary">
          Falar no WhatsApp
          <ExternalLink aria-hidden className="h-3.5 w-3.5" />
        </span>
      </div>
    </a>
  );
}

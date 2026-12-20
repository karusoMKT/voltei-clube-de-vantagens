import { useState } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LocateFixed, MapPin, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAX_RADIUS_METERS, MIN_RADIUS_METERS, currentPosition, locationErrorMessage, parseStoreLocation, type StoreLocation,
} from "@/lib/proximity";

type Saved = { latitude: number | null; longitude: number | null; proximity_radius_meters: number };

const locationQuery = (companyId: string) => queryOptions({
  queryKey: ["empresa", "localizacao", companyId],
  queryFn: async (): Promise<Saved> => {
    const { data, error } = await supabase.from("companies")
      .select("latitude,longitude,proximity_radius_meters").eq("id", companyId).maybeSingle();
    if (error || !data) throw new Error("Não conseguimos carregar a localização da loja.");
    return data;
  },
});

/** O dono marca o ponto da loja e o raio em que o cliente é avisado. */
export function StoreLocationSettings({ companyId }: { companyId: string }) {
  const { data, isError } = useQuery(locationQuery(companyId));
  return (
    <section aria-labelledby="location-title" className="space-y-4 rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"><MapPin className="h-5 w-5" /></span>
        <h2 id="location-title" className="text-xl font-extrabold">Localização da loja</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Clientes que ligaram o aviso de proximidade recebem um convite quando passam perto da loja com o app aberto.
      </p>
      {isError && <p role="alert" className="text-sm font-bold text-destructive">Não conseguimos carregar a localização da loja.</p>}
      {data ? <LocationForm key={`${data.latitude}:${data.longitude}:${data.proximity_radius_meters}`} companyId={companyId} saved={data} />
        : !isError && <p className="text-sm text-muted-foreground">Carregando...</p>}
    </section>
  );
}

function LocationForm({ companyId, saved }: { companyId: string; saved: Saved }) {
  const qc = useQueryClient();
  const [latitude, setLatitude] = useState(saved.latitude === null ? "" : String(saved.latitude));
  const [longitude, setLongitude] = useState(saved.longitude === null ? "" : String(saved.longitude));
  const [radius, setRadius] = useState(String(saved.proximity_radius_meters));
  const [locating, setLocating] = useState(false);

  const mutation = useMutation({
    mutationFn: async (value: StoreLocation) => {
      // latitude e longitude nulas removem o ponto da loja no banco.
      const args = { _company_id: companyId, _latitude: value.latitude, _longitude: value.longitude, _radius: value.radius };
      const { error } = await supabase.rpc("salvar_localizacao_loja", args as { _company_id: string; _latitude: number; _longitude: number; _radius: number });
      if (error) throw new Error(error.message);
      return value;
    },
    onSuccess: (value) => {
      toast.success(value.latitude === null ? "Localização removida. A loja não aparece mais nos avisos de proximidade." : "Localização da loja salva.");
      void qc.invalidateQueries({ queryKey: ["empresa", "localizacao", companyId] });
    },
    onError: (e) => toast.error(/raio|localiza|latitude|dono/i.test(e.message) ? e.message : "Não conseguimos salvar a localização agora."),
  });

  async function useCurrent() {
    setLocating(true);
    try {
      const p = await currentPosition();
      setLatitude(p.latitude.toFixed(6));
      setLongitude(p.longitude.toFixed(6));
      toast.success("Ponto preenchido com onde você está. Confira e toque em Salvar.");
    } catch (e) { toast.error(locationErrorMessage(e)); }
    finally { setLocating(false); }
  }

  const parsed = parseStoreLocation({ latitude, longitude, radius });
  const pin = parsed.ok && parsed.value.latitude !== null ? `${parsed.value.latitude},${parsed.value.longitude}` : null;
  const busy = mutation.isPending || locating;

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!parsed.ok) { toast.error(parsed.message); return; }
      mutation.mutate(parsed.value);
    }}>
      <Button type="button" variant="outline" disabled={busy} onClick={useCurrent} className="min-h-12 w-full rounded-2xl font-bold">
        <LocateFixed />{locating ? "Buscando sua localização..." : "Usar minha localização atual"}
      </Button>
      <p className="text-sm text-muted-foreground">Toque quando estiver dentro da loja. Se preferir, digite as coordenadas.</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="store-latitude">Latitude</Label>
          <Input id="store-latitude" inputMode="text" autoComplete="off" placeholder="-14.793900" disabled={busy}
            className="h-12 rounded-2xl" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="store-longitude">Longitude</Label>
          <Input id="store-longitude" inputMode="text" autoComplete="off" placeholder="-39.046000" disabled={busy}
            className="h-12 rounded-2xl" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
        </div>
      </div>
      {pin && (
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pin)}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-8 items-center gap-1 text-sm font-bold text-primary underline-offset-2 hover:underline">
          <MapPin aria-hidden className="h-4 w-4 shrink-0" />Conferir o ponto no mapa
        </a>
      )}
      <div className="space-y-2">
        <Label htmlFor="store-radius">Raio do aviso (metros)</Label>
        <Input id="store-radius" type="number" inputMode="numeric" min={MIN_RADIUS_METERS} max={MAX_RADIUS_METERS} step={1} required disabled={busy}
          className="h-12 rounded-2xl" value={radius} onChange={(e) => setRadius(e.target.value)} />
        <p className="text-sm text-muted-foreground">Entre {MIN_RADIUS_METERS} e {MAX_RADIUS_METERS} metros. Deixe latitude e longitude vazias para sair dos avisos de proximidade.</p>
      </div>
      <Button type="submit" variant="hero" size="xl" disabled={busy}><Save />{mutation.isPending ? "Salvando..." : "Salvar localização"}</Button>
    </form>
  );
}

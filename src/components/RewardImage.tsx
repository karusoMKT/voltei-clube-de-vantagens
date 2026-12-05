import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { rewardImagePath } from "@/lib/reward-image";

/** Reward photo with gift placeholder. Bucket is private, so stored URLs are signed for display. */
export function RewardImage({ url, name, className = "h-14 w-14" }: { url?: string | null | undefined; name: string; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const local = url?.startsWith("blob:") ? url : null;
  const path = local ? null : rewardImagePath(url);
  const { data: signed } = useQuery({ queryKey: ["reward-image", path], enabled: !!path, staleTime: 45 * 60 * 1000, queryFn: async () => {
    const { data } = await supabase.storage.from("reward-images").createSignedUrl(path!, 3600);
    return data?.signedUrl ?? null;
  } });
  const src = local ?? signed ?? null;
  return <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cream text-primary ${className}`}>
    {src && failed !== src ? <img src={src} alt={`Foto de ${name}`} className="h-full w-full object-cover" onError={() => setFailed(src)} /> : <Gift className="h-1/2 w-1/2" aria-label={`Sem foto: ${name}`} />}
  </span>;
}

export const REWARD_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, "jpg" | "png" | "webp"> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Returns the file extension or throws a friendly message. */
export function validateRewardImage(file: { type: string; size: number }): "jpg" | "png" | "webp" {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Escolha uma foto JPG, PNG ou WEBP.");
  if (file.size > REWARD_IMAGE_MAX_BYTES) throw new Error("A foto passa de 5 MB. Escolha uma imagem menor.");
  if (file.size === 0) throw new Error("Essa foto está vazia. Escolha outra.");
  return ext;
}

/** Storage path inside the private reward-images bucket, from a saved URL. */
export function rewardImagePath(url: string | null | undefined): string | null {
  return url?.match(/\/reward-images\/(.+?)(\?|$)/)?.[1] ?? null;
}

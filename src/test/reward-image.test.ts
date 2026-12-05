import { describe, expect, it } from "vitest";
import { rewardImagePath, validateRewardImage } from "@/lib/reward-image";

describe("foto do prêmio", () => {
  it("aceita JPG, PNG e WEBP até 5 MB", () => {
    expect(validateRewardImage({ type: "image/jpeg", size: 1000 })).toBe("jpg");
    expect(validateRewardImage({ type: "image/png", size: 5 * 1024 * 1024 })).toBe("png");
    expect(validateRewardImage({ type: "image/webp", size: 10 })).toBe("webp");
  });
  it("recusa outros formatos e arquivos acima de 5 MB", () => {
    expect(() => validateRewardImage({ type: "image/gif", size: 10 })).toThrow("JPG, PNG ou WEBP");
    expect(() => validateRewardImage({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toThrow("5 MB");
  });
  it("extrai o caminho da URL salva", () => {
    expect(rewardImagePath("https://x.supabase.co/storage/v1/object/public/reward-images/c1/a.png")).toBe("c1/a.png");
    expect(rewardImagePath(null)).toBeNull();
  });
});

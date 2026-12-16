import { createECDH } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deriveVapidKeys } from "@/lib/vapid";

describe("chaves de notificação", () => {
  it("derives a valid P-256 pair that matches the reference implementation", async () => {
    const pair = await deriveVapidKeys("semente-de-teste");
    const ecdh = createECDH("prime256v1");
    ecdh.setPrivateKey(Buffer.from(pair.privateKey, "base64url"));
    expect(ecdh.getPublicKey().toString("base64url")).toBe(pair.publicKey);
    expect(Buffer.from(pair.publicKey, "base64url")).toHaveLength(65);
  });

  it("is stable for the same seed and different for another", async () => {
    expect(await deriveVapidKeys("a")).toEqual(await deriveVapidKeys("a"));
    expect((await deriveVapidKeys("a")).publicKey).not.toBe((await deriveVapidKeys("b")).publicKey);
  });
});

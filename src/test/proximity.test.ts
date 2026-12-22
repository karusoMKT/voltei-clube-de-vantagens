import { describe, expect, it } from "vitest";
import {
  COOLDOWN_MS, canNotify, distanceMeters, nextStoreToNotify, parseCooldowns, parseStoreLocation,
  proximityMessage, readProximityResult, storesInRange, type NearbyStore,
} from "@/lib/proximity";
import { wantsNearby } from "@/lib/notifications";

const ilheus = { latitude: -14.7939, longitude: -39.046 };
const itabuna = { latitude: -14.7876, longitude: -39.2781 };
const store = (id: string, latitude: number, longitude: number, radius_meters = 300, is_member = false): NearbyStore =>
  ({ id, name: `Loja ${id}`, latitude, longitude, radius_meters, is_member });

describe("distância (Haversine)", () => {
  it("é zero no mesmo ponto e simétrica", () => {
    expect(distanceMeters(ilheus, ilheus)).toBe(0);
    expect(distanceMeters(ilheus, itabuna)).toBeCloseTo(distanceMeters(itabuna, ilheus), 6);
  });
  it("um milésimo de grau de latitude dá cerca de 111 metros", () => {
    const d = distanceMeters(ilheus, { latitude: ilheus.latitude + 0.001, longitude: ilheus.longitude });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112.5);
  });
  it("Ilhéus a Itabuna fica em torno de 25 km", () => {
    const km = distanceMeters(ilheus, itabuna) / 1000;
    expect(km).toBeGreaterThan(24);
    expect(km).toBeLessThan(26);
  });
});

describe("lojas dentro do raio", () => {
  const perto = store("perto", ilheus.latitude + 0.001, ilheus.longitude);          // ~111 m
  const medio = store("medio", ilheus.latitude + 0.002, ilheus.longitude);          // ~222 m
  const fora = store("fora", ilheus.latitude + 0.004, ilheus.longitude);            // ~445 m, raio 300
  const raioGrande = store("grande", ilheus.latitude + 0.004, ilheus.longitude, 500);

  it("usa o raio de cada loja e ordena da mais próxima", () => {
    expect(storesInRange(ilheus, [fora, medio, raioGrande, perto]).map((r) => r.store.id)).toEqual(["perto", "medio", "grande"]);
  });
  it("não encontra nada quando o cliente está em outra cidade", () => {
    expect(storesInRange(itabuna, [perto, medio, fora, raioGrande])).toEqual([]);
  });
});

describe("intervalo de 24 horas por loja", () => {
  const now = 1_800_000_000_000;
  it("bloqueia antes de 24 horas e libera a partir delas", () => {
    expect(canNotify(undefined, now)).toBe(true);
    expect(canNotify(now - 60_000, now)).toBe(false);
    expect(canNotify(now - COOLDOWN_MS + 1, now)).toBe(false);
    expect(canNotify(now - COOLDOWN_MS, now)).toBe(true);
  });
  it("pula a loja já avisada e escolhe a próxima dentro do raio", () => {
    const a = store("a", ilheus.latitude + 0.001, ilheus.longitude);
    const b = store("b", ilheus.latitude + 0.002, ilheus.longitude);
    expect(nextStoreToNotify(ilheus, [a, b], {}, now)?.id).toBe("a");
    expect(nextStoreToNotify(ilheus, [a, b], { a: now - 3_600_000 }, now)?.id).toBe("b");
    expect(nextStoreToNotify(ilheus, [a, b], { a: now - 3_600_000, b: now - 1000 }, now)).toBeNull();
    expect(nextStoreToNotify(ilheus, [a, b], { a: now - COOLDOWN_MS - 1, b: now - 1000 }, now)?.id).toBe("a");
  });
  it("descarta registros vencidos ou corrompidos do aparelho", () => {
    const raw = JSON.stringify({ recente: now - 1000, vencido: now - COOLDOWN_MS - 1, lixo: "ontem" });
    expect(parseCooldowns(raw, now)).toEqual({ recente: now - 1000 });
    expect(parseCooldowns("{não é json", now)).toEqual({});
    expect(parseCooldowns(null, now)).toEqual({});
  });
});

describe("texto do aviso", () => {
  const member = { name: "Oggi Sorvetes", member: true, missingPoints: 40 };
  const visitor = { name: "Oggi Sorvetes", member: false };
  const at = (index: number, total = 5) => () => (index + 0.1) / total;

  it("sorteia as cinco frases de quem participa e substitui loja e pontos", () => {
    const expected = [
      "Ei, tá passando pertinho da Oggi Sorvetes! Vai passar direto mesmo ou vai garantir seus pontos? 😉",
      "Olha quem tá logo ali: Oggi Sorvetes! Faltam só 40 pts pro seu próximo prêmio. Passa lá!",
      "Deu a hora de uma paradinha na Oggi Sorvetes! Você tá bem perto — aproveita pra pontuar hoje.",
      "Seu prêmio na Oggi Sorvetes tá quase no bolso (faltam 40 pts). E você já tá do lado!",
      "Passando perto da Oggi Sorvetes? Dá um pulo lá, mostra seu QR e soma mais pontos no seu clube!",
    ];
    expect(expected.map((_, index) => proximityMessage(member, at(index)))).toEqual(expected);
    for (const message of expected) {
      expect(message).not.toContain("{loja}");
      expect(message).not.toContain("{pontos}");
    }
  });

  it("sorteia as cinco frases de quem ainda não participa e substitui a loja", () => {
    const expected = [
      "Olha só quem tá aqui pertinho: Oggi Sorvetes! Passa lá pra conhecer e já começar a juntar pontos.",
      "Você tá do lado de uma loja parceira do Voltei! Que tal conhecer a Oggi Sorvetes hoje?",
      "Passando pela região? A Oggi Sorvetes faz parte do clube — entra lá pra conhecer e já pontuar!",
      "Se bater a curiosidade, a Oggi Sorvetes tá logo ali do lado e tem vantagens pro pessoal do Voltei.",
      "Dica rápida de quem tá perto: a Oggi Sorvetes tá te esperando! Passa lá e entra pro clube deles.",
    ];
    expect(expected.map((_, index) => proximityMessage(visitor, at(index)))).toEqual(expected);
    expect(expected.every((message) => !message.includes("{loja}") && !message.includes("{pontos}"))).toBe(true);
  });

  it("sem pontos faltantes, sorteia só as três frases que não mencionam pontos", () => {
    const withoutReward = { name: "Oggi", member: true, missingPoints: null };
    const expected = [
      "Ei, tá passando pertinho da Oggi! Vai passar direto mesmo ou vai garantir seus pontos? 😉",
      "Deu a hora de uma paradinha na Oggi! Você tá bem perto — aproveita pra pontuar hoje.",
      "Passando perto da Oggi? Dá um pulo lá, mostra seu QR e soma mais pontos no seu clube!",
    ];
    expect(expected.map((_, index) => proximityMessage(withoutReward, at(index, 3)))).toEqual(expected);
    expect(proximityMessage({ ...withoutReward, missingPoints: 0 }, () => 0.99)).not.toContain("{pontos}");
  });
});

describe("resposta do banco", () => {
  it("aceita o aviso criado e recusa formatos inesperados", () => {
    expect(readProximityResult({ notified: true, title: "Você está pertinho!", body: "Ei!", member: true, company_id: "c1" }))
      .toEqual({ notified: true, title: "Você está pertinho!", body: "Ei!", member: true, companyId: "c1" });
    expect(readProximityResult({ notified: false, reason: "cooldown" })).toEqual({ notified: false, reason: "cooldown" });
    expect(readProximityResult({ notified: true })).toEqual({ notified: false, reason: "invalid" });
    expect(readProximityResult(null)).toEqual({ notified: false, reason: "invalid" });
  });
});

describe("preferência e localização da loja", () => {
  it("o aviso de proximidade começa desligado", () => {
    expect(wantsNearby(null)).toBe(false);
    expect(wantsNearby({ new_rewards: true })).toBe(false);
    expect(wantsNearby({ nearby_stores: true })).toBe(true);
  });
  it("valida ponto e raio, aceita vírgula e permite remover o ponto", () => {
    expect(parseStoreLocation({ latitude: "-14,7939", longitude: "-39.046", radius: "300" }))
      .toEqual({ ok: true, value: { latitude: -14.7939, longitude: -39.046, radius: 300 } });
    expect(parseStoreLocation({ latitude: "", longitude: " ", radius: "300" }))
      .toEqual({ ok: true, value: { latitude: null, longitude: null, radius: 300 } });
    expect(parseStoreLocation({ latitude: "-14.79", longitude: "", radius: "300" }).ok).toBe(false);
    expect(parseStoreLocation({ latitude: "-91", longitude: "-39", radius: "300" }).ok).toBe(false);
    expect(parseStoreLocation({ latitude: "-14.79", longitude: "-39", radius: "49" }).ok).toBe(false);
    expect(parseStoreLocation({ latitude: "-14.79", longitude: "-39", radius: "2001" }).ok).toBe(false);
    expect(parseStoreLocation({ latitude: "-14.79", longitude: "-39", radius: "" }).ok).toBe(false);
  });
});

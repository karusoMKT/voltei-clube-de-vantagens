import { describe, expect, it } from "vitest";
import {
  CATEGORIES, MILESTONES, badgeLabel, isPushEndpoint, markRead, memberRecipients, newMilestone, newStoreRecipients,
  notificationCompanyId, notificationTarget, ownerRecipients, timeAgo, unreadCount, wantsNotification,
} from "@/lib/notifications";

const people = [
  { id: "ana", role: "cliente", city: "Ilhéus", prefs: null },
  { id: "bia", role: "cliente", city: "ilheus ", prefs: { new_rewards: false, new_stores: false } },
  { id: "caio", role: "cliente", city: "Itabuna", prefs: { new_promotions: false } },
  { id: "dono", role: "dono", city: "Ilhéus", prefs: null },
];

describe("preferências de notificação", () => {
  it("keeps every category on until the person turns it off", () => {
    expect(wantsNotification(null, "new_rewards")).toBe(true);
    expect(wantsNotification({}, "weekly_ranking")).toBe(true);
    expect(wantsNotification({ new_rewards: false }, "new_rewards")).toBe(false);
    expect(wantsNotification({ new_rewards: false }, "new_promotions")).toBe(true);
  });

  it("offers three categories to customers and three to store owners", () => {
    expect(CATEGORIES.cliente.map((c) => c.key)).toEqual(["new_rewards", "new_promotions", "new_stores"]);
    expect(CATEGORIES.empresa.map((c) => c.key)).toEqual(["member_milestones", "weekly_ranking", "weekly_rewards"]);
  });
});

describe("destinatários", () => {
  it("notifies only customers who joined the store and kept the category on", () => {
    expect(memberRecipients(people, ["ana", "bia", "dono"], "new_rewards")).toEqual(["ana"]);
    expect(memberRecipients(people, ["ana", "bia", "caio"], "new_promotions")).toEqual(["ana", "bia"]);
    expect(memberRecipients(people, ["ana"], "new_rewards", false)).toEqual([]);
  });

  it("notifies customers of the same city about a new store, once, skipping members", () => {
    const store = { id: "loja", city: "ILHÉUS", active: true };
    expect(newStoreRecipients(people, store, [])).toEqual(["ana"]);
    expect(newStoreRecipients(people, store, ["ana"])).toEqual([]);
    expect(newStoreRecipients(people, store, [], ["ana"])).toEqual([]);
    expect(newStoreRecipients(people, { ...store, active: false }, [])).toEqual([]);
    expect(newStoreRecipients(people, { ...store, city: null }, [])).toEqual([]);
  });

  it("sends store notices only to the owners of that store", () => {
    const staff = [
      { id: "dono", role: "dono", companyId: "loja", prefs: null },
      { id: "caixa", role: "funcionario", companyId: "loja", prefs: null },
      { id: "outro", role: "dono", companyId: "outra", prefs: null },
      { id: "quieto", role: "dono", companyId: "loja", prefs: { weekly_ranking: false } },
    ];
    expect(ownerRecipients(staff, "loja", "weekly_ranking")).toEqual(["dono"]);
    expect(ownerRecipients(staff, "loja", "member_milestones")).toEqual(["dono", "quieto"]);
  });
});

describe("marcos de clientes", () => {
  it("starts at 50, 100, 250 and 500 members", () => {
    expect(MILESTONES.slice(0, 4)).toEqual([50, 100, 250, 500]);
  });

  it("fires when a milestone is reached and never repeats it", () => {
    expect(newMilestone(49, [])).toBeNull();
    expect(newMilestone(50, [])).toBe(50);
    expect(newMilestone(51, [50])).toBeNull();
    expect(newMilestone(100, [50])).toBe(100);
    expect(newMilestone(100, [50, 100])).toBeNull();
  });

  it("announces only the highest milestone when several are crossed at once", () => {
    expect(newMilestone(260, [])).toBe(250);
  });
});

describe("leitura de notificações", () => {
  const list = [
    { id: "a", read_at: null },
    { id: "b", read_at: "2026-12-01T10:00:00Z" },
    { id: "c", read_at: null },
  ];

  it("counts unread notices and caps the badge", () => {
    expect(unreadCount(list)).toBe(2);
    expect(badgeLabel(3)).toBe("3");
    expect(badgeLabel(12)).toBe("9+");
  });

  it("marks one notice as read without touching the others", () => {
    const next = markRead(list, "a", "now");
    expect(next.map((n) => n.read_at)).toEqual(["now", "2026-12-01T10:00:00Z", null]);
  });

  it("marks all as read and keeps the original read time", () => {
    const next = markRead(list, null, "now");
    expect(unreadCount(next)).toBe(0);
    expect(next[1]?.read_at).toBe("2026-12-01T10:00:00Z");
  });
});

describe("destino ao tocar", () => {
  it("opens only known screens of the person's own area", () => {
    expect(notificationTarget("/cliente/premios", "cliente")).toBe("/cliente/premios");
    expect(notificationTarget("/empresa/resumo", "empresa")).toBe("/empresa/resumo");
    expect(notificationTarget("/empresa/resumo", "cliente")).toBeNull();
    expect(notificationTarget("https://exemplo.com", "cliente")).toBeNull();
    expect(notificationTarget("/admin", "empresa")).toBeNull();
    expect(notificationTarget(null, "cliente")).toBeNull();
  });

  it("reads the store from the notice data", () => {
    expect(notificationCompanyId({ company_id: "loja" })).toBe("loja");
    expect(notificationCompanyId({ company_id: 3 })).toBeNull();
    expect(notificationCompanyId(null)).toBeNull();
  });
});

describe("envio para o celular", () => {
  it("accepts only browser notification services over https", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isPushEndpoint("https://exemplo.com/fcm.googleapis.com")).toBe(false);
    expect(isPushEndpoint("https://fcm.googleapis.com.exemplo.com/x")).toBe(false);
    expect(isPushEndpoint("nada")).toBe(false);
  });
});

describe("tempo do aviso", () => {
  const now = new Date("2026-12-16T12:00:00Z").getTime();
  it("shows a short relative time", () => {
    expect(timeAgo("2026-12-16T11:59:40Z", now)).toBe("agora");
    expect(timeAgo("2026-12-16T11:45:00Z", now)).toBe("há 15 min");
    expect(timeAgo("2026-12-16T09:00:00Z", now)).toBe("há 3 h");
    expect(timeAgo("2026-12-15T10:00:00Z", now)).toBe("ontem");
    expect(timeAgo("2026-12-13T10:00:00Z", now)).toBe("há 3 dias");
  });
});

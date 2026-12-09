import { describe, expect, it } from "vitest";
import { SUMMARY_PERIODS, clubMetricsSchema, summaryPeriodSchema } from "@/lib/company-panels";

describe("métricas do clube por período", () => {
  it("aceita só os quatro períodos oferecidos", () => {
    expect(SUMMARY_PERIODS.map((p) => p.value)).toEqual(["mes", "7d", "30d", "total"]);
    for (const p of SUMMARY_PERIODS) expect(summaryPeriodSchema.parse(p.value)).toBe(p.value);
    expect(() => summaryPeriodSchema.parse("90d")).toThrow();
  });
  it("exige todos os indicadores numéricos", () => {
    expect(() => clubMetricsSchema.parse({ customers: 1, newCustomers: 1, pointsGiven: 1, redemptions: 0 })).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { reportDateBounds } from "./reportDates";

describe("reportDateBounds", () => {
  it("uses inclusive São Paulo local-day boundaries for a current date", () => {
    const bounds = reportDateBounds({ from: "2026-11-28", to: "2026-11-28" });
    expect(bounds.from?.toISOString()).toBe("2026-11-28T03:00:00.000Z");
    expect(bounds.to?.toISOString()).toBe("2026-11-29T02:59:59.999Z");
  });

  it("starts a historical spring-forward day at its first existing local instant", () => {
    const bounds = reportDateBounds({ from: "2018-11-04", to: "2018-11-04" });
    expect(bounds.from?.toISOString()).toBe("2018-11-04T03:00:00.000Z");
    expect(bounds.to?.toISOString()).toBe("2018-11-05T01:59:59.999Z");
  });

  it("includes the repeated hour on a historical fall-back day", () => {
    const bounds = reportDateBounds({ from: "2019-02-16", to: "2019-02-16" });
    expect(bounds.from?.toISOString()).toBe("2019-02-16T02:00:00.000Z");
    expect(bounds.to?.toISOString()).toBe("2019-02-17T02:59:59.999Z");
  });

  it("rejects impossible dates and reversed periods", () => {
    expect(() => reportDateBounds({ from: "2026-02-30" })).toThrow(/datas válidas/i);
    expect(() => reportDateBounds({ from: "2026-11-29", to: "2026-11-28" })).toThrow(/anterior ou igual/i);
  });
});

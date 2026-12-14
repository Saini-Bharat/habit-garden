import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { computeCompleted, setLog, getLogsInRange, getCompletedKeys } from "@/lib/logs";

const U = "u1";
const H = "h1";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("computeCompleted", () => {
  it("checkbox is completed only when true", () => {
    expect(computeCompleted("checkbox", true)).toBe(true);
    expect(computeCompleted("checkbox", false)).toBe(false);
  });
  it("quantity with goal needs to meet the goal", () => {
    expect(computeCompleted("quantity", 20, 20)).toBe(true);
    expect(computeCompleted("quantity", 19, 20)).toBe(false);
  });
  it("quantity without goal is completed when above zero", () => {
    expect(computeCompleted("quantity", 1)).toBe(true);
    expect(computeCompleted("quantity", 0)).toBe(false);
  });
});

describe("logs data layer", () => {
  it("upserts one log per habit per day", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: true });
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: false });
    const logs = await getLogsInRange(U, "2026-12-01", "2026-12-31");
    expect(logs).toHaveLength(1);
    expect(logs[0].completed).toBe(false);
  });

  it("stores quantity completion against the goal", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "quantity", value: 25, goal: 20 });
    const [log] = await getLogsInRange(U, "2026-12-15", "2026-12-15");
    expect(log.value).toBe(25);
    expect(log.completed).toBe(true);
  });

  it("returns only completed day keys for a habit", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: false });
    const keys = await getCompletedKeys(U, H);
    expect(keys).toEqual(["2026-12-14"]);
  });
});

import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { generateToken, hashToken, createToken, consumeToken } from "@/lib/tokens";

describe("token helpers (pure)", () => {
  it("hashes deterministically and not equal to the raw", () => {
    const raw = generateToken();
    expect(hashToken(raw)).toBe(hashToken(raw));
    expect(hashToken(raw)).not.toBe(raw);
  });
  it("generates distinct tokens", () => {
    expect(generateToken()).not.toBe(generateToken());
  });
});

describe("token data layer", () => {
  beforeAll(startMongo);
  afterAll(stopMongo);
  afterEach(clearCollections);

  it("creates then consumes a reset token once", async () => {
    const raw = await createToken({ email: "A@b.com", type: "reset", ttlMs: 60_000 });
    expect(await consumeToken(raw, "reset")).toEqual({ email: "a@b.com" });
    expect(await consumeToken(raw, "reset")).toBeNull(); // single-use
  });
  it("rejects the wrong type", async () => {
    const raw = await createToken({ email: "a@b.com", type: "verify", ttlMs: 60_000 });
    expect(await consumeToken(raw, "reset")).toBeNull();
  });
  it("rejects an expired token", async () => {
    const raw = await createToken({ email: "a@b.com", type: "reset", ttlMs: -1000 });
    expect(await consumeToken(raw, "reset")).toBeNull();
  });
});

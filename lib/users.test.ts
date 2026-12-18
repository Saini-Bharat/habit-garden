import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import {
  User,
  createCredentialsUser,
  getUserByEmail,
  getUserById,
  setEmailVerifiedByEmail,
  updatePasswordByEmail,
  getCachedInsight,
  setCachedInsight,
  getGardenShareToken,
  enableGardenShare,
  disableGardenShare,
  regenerateGardenShare,
  getUserByGardenShareToken,
} from "@/lib/users";

beforeAll(async () => {
  await startMongo();
  await User.init(); // ensure the unique email index is built
});
afterAll(stopMongo);
afterEach(clearCollections);

describe("users data layer", () => {
  it("creates a credentials user and finds it by email (case-insensitive)", async () => {
    await createCredentialsUser({ name: "Bharat", email: "Me@Example.com", passwordHash: "h" });
    const found = await getUserByEmail("me@example.com");
    expect(found?.name).toBe("Bharat");
    expect(found?.passwordHash).toBe("h");
    expect(found?.email).toBe("me@example.com");
    expect(typeof found?.id).toBe("string");
  });

  it("returns null for an unknown email", async () => {
    expect(await getUserByEmail("nobody@example.com")).toBeNull();
  });

  it("rejects a duplicate email", async () => {
    await createCredentialsUser({ name: "A", email: "dup@example.com", passwordHash: "h" });
    await expect(
      createCredentialsUser({ name: "B", email: "dup@example.com", passwordHash: "h2" })
    ).rejects.toThrow();
  });

  it("reads a user by id with verified flag", async () => {
    const u = await createCredentialsUser({ name: "A", email: "byid@example.com", passwordHash: "h" });
    const got = await getUserById(u.id);
    expect(got?.email).toBe("byid@example.com");
    expect(got?.emailVerified).toBe(false);
  });

  it("marks a user verified and updates password", async () => {
    await createCredentialsUser({ name: "A", email: "v@example.com", passwordHash: "old" });
    await setEmailVerifiedByEmail("v@example.com");
    await updatePasswordByEmail("v@example.com", "new");
    const u = await getUserByEmail("v@example.com");
    expect(u?.passwordHash).toBe("new");
    const byId = await getUserById(u!.id);
    expect(byId?.emailVerified).toBe(true);
  });

  it("round-trips a cached coach insight", async () => {
    const u = await createCredentialsUser({ name: "A", email: "coach@example.com", passwordHash: "h" });
    expect(await getCachedInsight(u.id)).toBeNull();
    await setCachedInsight(u.id, "Keep going on flute.");
    const got = await getCachedInsight(u.id);
    expect(got?.text).toBe("Keep going on flute.");
    expect(got?.at).toBeInstanceOf(Date);
  });

  it("manages garden sharing: enable is idempotent, regenerate issues a new token, disable clears it", async () => {
    const u = await createCredentialsUser({ name: "A", email: "share@example.com", passwordHash: "h" });
    expect(await getGardenShareToken(u.id)).toBeNull();

    const token1 = await enableGardenShare(u.id);
    expect(token1).toBeTruthy();
    expect(await getGardenShareToken(u.id)).toBe(token1);

    const token1Again = await enableGardenShare(u.id);
    expect(token1Again).toBe(token1);

    const token2 = await regenerateGardenShare(u.id);
    expect(token2).not.toBe(token1);
    expect(await getGardenShareToken(u.id)).toBe(token2);

    await disableGardenShare(u.id);
    expect(await getGardenShareToken(u.id)).toBeNull();
  });

  it("looks up a user by their garden share token, and returns null for an unknown token", async () => {
    const u = await createCredentialsUser({ name: "Bharat", email: "lookup@example.com", passwordHash: "h" });
    const token = await enableGardenShare(u.id);
    const found = await getUserByGardenShareToken(token);
    expect(found?.id).toBe(u.id);
    expect(found?.name).toBe("Bharat");
    expect(await getUserByGardenShareToken("not-a-real-token")).toBeNull();
  });

  it("lets multiple users disable garden sharing without a unique-index collision", async () => {
    const a = await createCredentialsUser({ name: "A", email: "disable-a@example.com", passwordHash: "h" });
    const b = await createCredentialsUser({ name: "B", email: "disable-b@example.com", passwordHash: "h" });
    await enableGardenShare(a.id);
    await enableGardenShare(b.id);
    await disableGardenShare(a.id);
    await disableGardenShare(b.id);
    expect(await getGardenShareToken(a.id)).toBeNull();
    expect(await getGardenShareToken(b.id)).toBeNull();
  });
});

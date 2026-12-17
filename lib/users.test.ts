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
});

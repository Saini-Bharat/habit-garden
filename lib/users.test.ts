import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { User, createCredentialsUser, getUserByEmail } from "@/lib/users";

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
});

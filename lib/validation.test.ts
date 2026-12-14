import { describe, expect, it } from "vitest";
import { validateSignup } from "@/lib/validation";

describe("validateSignup", () => {
  it("accepts valid input", () => {
    expect(validateSignup({ name: "Bharat", email: "a@b.com", password: "longenough" })).toEqual([]);
  });
  it("flags a missing name", () => {
    expect(validateSignup({ name: " ", email: "a@b.com", password: "longenough" })).toContain("Name is required");
  });
  it("flags a bad email", () => {
    expect(validateSignup({ name: "X", email: "nope", password: "longenough" })).toContain("Enter a valid email");
  });
  it("flags a short password", () => {
    expect(validateSignup({ name: "X", email: "a@b.com", password: "short" })).toContain(
      "Password must be at least 8 characters"
    );
  });
});

import { describe, expect, it } from "vitest";
import { signInSchema, signUpSchema } from "@/lib/auth-schemas";

describe("signInSchema", () => {
  it("normalizes the email to trimmed lowercase", () => {
    const result = signInSchema.parse({ email: "  Demo@Ledgerly.TEST ", password: "x" });
    expect(result.email).toBe("demo@ledgerly.test");
  });

  it("rejects an invalid email or empty password", () => {
    expect(signInSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("signUpSchema", () => {
  const valid = { name: "Sam", email: "sam@example.com", password: "long-enough" };

  it("accepts valid input", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("requires passwords between 8 and 72 characters", () => {
    expect(signUpSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, password: "x".repeat(73) }).success).toBe(false);
  });

  it("requires a name", () => {
    expect(signUpSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
  });
});

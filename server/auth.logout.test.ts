import { describe, expect, it } from "vitest";
import { ORBIT_SESSION_COOKIE, passwordHash, passwordMatches, sessionCookieOptions } from "./auth";

describe("OrbitCheck authentication security", () => {
  it("stores passwords as one-way bcrypt hashes and verifies them", async () => {
    const password = "A-Safe-Test-Password-2026!";
    const hash = await passwordHash(password);
    expect(hash).not.toBe(password);
    expect(hash.startsWith("$2")).toBe(true);
    await expect(passwordMatches(password, hash)).resolves.toBe(true);
    await expect(passwordMatches("wrong-password", hash)).resolves.toBe(false);
  });

  it("uses a secure, HTTP-only, cross-site session cookie for HTTPS preview", () => {
    expect(ORBIT_SESSION_COOKIE).toBe("orbitcheck_session");
    expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: "none", path: "/" });
  });
});

// @vitest-environment node
import { describe, test, expect, vi, beforeEach } from "vitest";
import { SignJWT } from "jose";

// Must be declared before vi.mock factory runs
const mockCookieGet = vi.fn();
const mockCookieSet = vi.fn();
const mockCookieDelete = vi.fn();

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
    set: mockCookieSet,
    delete: mockCookieDelete,
  })),
}));

import { createSession, getSession, deleteSession, verifySession } from "@/lib/auth";
import type { NextRequest } from "next/server";

const JWT_SECRET = new TextEncoder().encode("development-secret-key");

async function makeToken(payload: object, expiresIn = "7d") {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(expiresIn)
    .setIssuedAt()
    .sign(JWT_SECRET);
}

function makeMockRequest(token?: string): NextRequest {
  return {
    cookies: {
      get: vi.fn((name: string) =>
        name === "auth-token" && token ? { value: token } : undefined
      ),
    },
  } as unknown as NextRequest;
}

beforeEach(() => {
  mockCookieGet.mockReset();
  mockCookieSet.mockReset();
  mockCookieDelete.mockReset();
});

describe("createSession", () => {
  test("sets an httpOnly cookie with auth-token name", async () => {
    await createSession("user-1", "test@example.com");

    expect(mockCookieSet).toHaveBeenCalledOnce();
    const [name, , options] = mockCookieSet.mock.calls[0];
    expect(name).toBe("auth-token");
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
  });

  test("cookie value is a valid JWT containing userId and email", async () => {
    const { jwtVerify } = await import("jose");

    await createSession("user-42", "hello@world.com");

    const token = mockCookieSet.mock.calls[0][1] as string;
    const { payload } = await jwtVerify(token, JWT_SECRET);

    expect(payload.userId).toBe("user-42");
    expect(payload.email).toBe("hello@world.com");
  });

  test("cookie expiry is approximately 7 days from now", async () => {
    const before = Date.now();
    await createSession("u", "u@u.com");
    const after = Date.now();

    const options = mockCookieSet.mock.calls[0][2] as { expires: Date };
    const expiresMs = options.expires.getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    expect(expiresMs).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
  });
});

describe("getSession", () => {
  test("returns null when no token cookie is present", async () => {
    mockCookieGet.mockReturnValue(undefined);

    const session = await getSession();
    expect(session).toBeNull();
  });

  test("returns session payload for a valid token", async () => {
    const payload = {
      userId: "user-1",
      email: "a@b.com",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };
    const token = await makeToken(payload);
    mockCookieGet.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).not.toBeNull();
    expect(session?.userId).toBe("user-1");
    expect(session?.email).toBe("a@b.com");
  });

  test("returns null for a tampered / invalid token", async () => {
    mockCookieGet.mockReturnValue({ value: "not.a.valid.jwt" });

    const session = await getSession();
    expect(session).toBeNull();
  });

  test("returns null for an expired token", async () => {
    const pastTimestamp = Math.floor(Date.now() / 1000) - 10; // 10 seconds ago
    const token = await new SignJWT({ userId: "u", email: "e@e.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(pastTimestamp)
      .setIssuedAt()
      .sign(JWT_SECRET);

    mockCookieGet.mockReturnValue({ value: token });
    const session = await getSession();
    expect(session).toBeNull();
  });
});

describe("deleteSession", () => {
  test("deletes the auth-token cookie", async () => {
    await deleteSession();

    expect(mockCookieDelete).toHaveBeenCalledOnce();
    expect(mockCookieDelete).toHaveBeenCalledWith("auth-token");
  });
});

describe("verifySession", () => {
  test("returns null when no token is in the request", async () => {
    const req = makeMockRequest();
    const session = await verifySession(req);
    expect(session).toBeNull();
  });

  test("returns session payload for a valid request token", async () => {
    const payload = {
      userId: "user-99",
      email: "req@test.com",
      expiresAt: new Date(),
    };
    const token = await makeToken(payload);
    const req = makeMockRequest(token);

    const session = await verifySession(req);

    expect(session).not.toBeNull();
    expect(session?.userId).toBe("user-99");
    expect(session?.email).toBe("req@test.com");
  });

  test("returns null for an invalid request token", async () => {
    const req = makeMockRequest("invalid.token.value");
    const session = await verifySession(req);
    expect(session).toBeNull();
  });
});

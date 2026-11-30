import { afterEach, describe, expect, it, vi } from "vitest";

import { multiplayerEnabled, originAllowed, VIEWER_ID } from "./server";

describe("presence route guards", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("only lets our own pages open sockets", () => {
    expect(originAllowed("https://endless.example", "endless.example")).toBe(true);
    expect(originAllowed("https://evil.example", "endless.example")).toBe(false);
    expect(originAllowed(null, "endless.example")).toBe(false);
    expect(originAllowed("not a url", "endless.example")).toBe(false);
    vi.stubEnv("PRESENCE_ALLOWED_ORIGINS", "http://localhost:3000, https://preview.example");
    expect(originAllowed("http://localhost:3000", "endless.example")).toBe(true);
    expect(originAllowed("https://preview.example", "endless.example")).toBe(true);
  });

  it("has a kill switch", () => {
    expect(multiplayerEnabled()).toBe(true);
    vi.stubEnv("MULTIPLAYER", "off");
    expect(multiplayerEnabled()).toBe(false);
  });

  it("accepts only well-formed viewer ids", () => {
    expect(VIEWER_ID.test("0f8e2a6c9b1d4e7f8a2b3c4d5e6f7a8b")).toBe(true);
    expect(VIEWER_ID.test("short")).toBe(false);
    expect(VIEWER_ID.test("has spaces in it")).toBe(false);
  });
});

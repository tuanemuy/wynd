import { describe, expect, it } from "vitest";
import { RandomTokenGenerator as tokens } from "../tokenGenerator";

describe("TokenGenerator", () => {
  it("TC-ports-tokenGenerator-01 returns the hash of the token", () => {
    const { token, hash } = tokens.generate();
    expect(tokens.hash(token)).toBe(hash);
  });

  it("TC-ports-tokenGenerator-02 does not return the token as its hash", () => {
    const { token, hash } = tokens.generate();
    expect(hash).not.toBe(token);
    expect(hash).not.toContain(token);
  });

  it("TC-ports-tokenGenerator-03 never repeats a token or a hash", () => {
    const made = Array.from({ length: 1000 }, () => tokens.generate());
    expect(new Set(made.map(({ token }) => token)).size).toBe(1000);
    expect(new Set(made.map(({ hash }) => hash)).size).toBe(1000);
  });

  it("TC-ports-tokenGenerator-04 hashes a token the same each time", () => {
    const { token } = tokens.generate();
    expect(tokens.hash(token)).toBe(tokens.hash(token));
  });

  it("TC-ports-tokenGenerator-05 hashes two tokens differently", () => {
    const [first, second] = [tokens.generate(), tokens.generate()];
    expect(tokens.hash(first.token)).not.toBe(tokens.hash(second.token));
  });

  it("makes tokens of 32 bytes that fit a cookie and a URL", () => {
    expect(tokens.generate().token).toMatch(/^[\w-]{43}$/);
  });
});

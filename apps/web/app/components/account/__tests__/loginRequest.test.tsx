import { afterEach, expect, it, vi } from "vitest";
import {
  forgetLoginRequest,
  readLoginRequest,
  rememberLoginRequest,
} from "../loginRequest";

const MINUTES = 60_000;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("remembers a request for as long as the link works", () => {
  expect(readLoginRequest(0)).toBeNull();
  rememberLoginRequest("a@example.com", 0);
  expect(readLoginRequest(15 * MINUTES - 1)).toBe("a@example.com");
  expect(readLoginRequest(15 * MINUTES)).toBeNull();
  // The clock of the device went back.
  expect(readLoginRequest(-1)).toBeNull();
  forgetLoginRequest();
  expect(readLoginRequest(0)).toBeNull();
});

it.each([
  "",
  "{",
  "null",
  '{"email":1,"at":0}',
  '"a@example.com"',
])("ignores what is no request: %j", (stored) => {
  localStorage.setItem("wynd.loginRequest", stored);
  expect(readLoginRequest(0)).toBeNull();
});

it("goes on without a storage", () => {
  const denied = () => {
    throw new Error("denied");
  };
  vi.stubGlobal("localStorage", {
    getItem: denied,
    setItem: denied,
    removeItem: denied,
  });
  rememberLoginRequest("a@example.com", 0);
  expect(readLoginRequest(0)).toBeNull();
  forgetLoginRequest();
});

import { expect, it } from "vitest";
import { withPublicIcon } from "../publicIcon";

it("keeps the icon of a verified store only", () => {
  const store = { name: "Luna", iconUrl: "/i", photoUrl: "/p" };
  expect(withPublicIcon({ ...store, verified: true })).toEqual({
    ...store,
    verified: true,
  });
  expect(withPublicIcon({ ...store, verified: false })).toEqual({
    ...store,
    verified: false,
    iconUrl: null,
  });
});

import { expect, it } from "vitest";
import { type WithPublicIcon, withPublicIcon } from "../publicIcon";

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

it("is the only way to a store that the screens take", () => {
  const raw = { iconUrl: "/i", verified: true };
  const shown: WithPublicIcon<typeof raw> = withPublicIcon(raw);
  // @ts-expect-error An icon that nobody checked is no public one.
  const unchecked: WithPublicIcon<typeof raw> = raw;
  expect(shown).toEqual(unchecked);
});

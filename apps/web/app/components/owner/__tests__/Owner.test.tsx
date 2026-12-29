import type { StoreId } from "@repo/core/domain/shared/id";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  noticeText,
  renderInRouter,
} from "@/components/bookmark/__tests__/renderInRouter";
import { submitReportFn } from "@/components/store/action";
import {
  type OwnedStore,
  type OwnerPage,
  runOwnerCommandFn,
  uploadPhotoFn,
} from "../action";
import { Owner } from "../Owner";
import { shrinkPhoto } from "../shrinkPhoto";

vi.mock("../action", () => ({
  runOwnerCommandFn: vi.fn(),
  uploadPhotoFn: vi.fn(),
}));
vi.mock("@/components/store/action", () => ({ submitReportFn: vi.fn() }));
vi.mock("../shrinkPhoto", () => ({ shrinkPhoto: vi.fn() }));
vi.mock("@/components/explore/MapLayer", () => ({ MapLayer: () => null }));

const onLeave = vi.fn();
const onReopen = vi.fn();
const onTold = vi.fn();
/** What the server has by the time the screen loads again. */
let loadAgain = (_: OwnerPage) => {};
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const FACTS = {
  name: "喫茶 水音",
  address: "京都府京都市中京区木屋町通三条下る12",
  category: "cafe",
} as const;
const look = {
  ...FACTS,
  location: { lat: 35, lng: 135 },
  iconUrl: null,
  photoUrl: null,
};
const owned = (overrides: Partial<OwnedStore> = {}) =>
  ({
    kind: "Owned",
    handle: "kissa.mizune",
    store: {
      ...look,
      id: "s" as StoreId,
      version: 3,
      state: "listed",
      awaitingReview: false,
      verified: true,
      handle: "kissa.mizune",
      url: "https://instagram.com/kissa.mizune",
      bio: null,
      links: [],
      ...overrides,
    },
  }) as const;
const registration = { ...look, storeId: null, bio: null };
const unregistered = {
  kind: "Unregistered",
  handle: "kissa.mizune",
  registration,
} as const;
const claimable = {
  kind: "Claimable",
  handle: "kissa.mizune",
  store: look,
} as const;

type Given = Partial<ComponentProps<typeof Owner>>;
function Work({ task: first = null, page: loaded, ...given }: Given) {
  const [task, setTask] = useState(first);
  const [page, setPage] = useState<OwnerPage>(loaded ?? owned());
  loadAgain = setPage;
  return (
    <Owner
      failed={null}
      appUrl="https://wynd.example"
      onReopen={onReopen}
      onTold={onTold}
      {...given}
      page={page}
      task={task}
      onTask={setTask}
      onLeave={() => {
        onLeave();
        setTask(null);
      }}
    />
  );
}
const show = (given: Given = {}) => renderInRouter(<Work {...given} />);
const button = (name: string | RegExp) => {
  const found = screen.getAllByRole("button", { name }).at(-1);
  if (!found) throw new Error(String(name));
  return found;
};
const tap = async (...names: (string | RegExp)[]) => {
  for (const name of names) await act(async () => button(name).click());
};
const answer = (kind: string) =>
  vi.mocked(runOwnerCommandFn).mockResolvedValue({ kind } as never);
/** Lets the test look at the screen before the answer. */
const hold = (send: typeof runOwnerCommandFn | typeof uploadPhotoFn) => {
  let finish = (_: unknown) => {};
  vi.mocked(send as typeof runOwnerCommandFn).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }) as never,
  );
  return (kind: string) => act(async () => finish({ kind }));
};
const sent = () =>
  vi.mocked(runOwnerCommandFn).mock.calls.map(([options]) => options?.data);
const alerts = () =>
  screen.queryAllByRole("alert").map(({ textContent }) => textContent);
const link = (name: string) =>
  screen.getByRole("link", { name }).getAttribute("href");

const opened = { storeId: "s", version: 3 };
const MENU = "掲載と本人確認のメニュー";
const PHOTO = "写真を編集";

describe("before a store is verified", () => {
  it.each([
    ["personal", "Pro account required"],
    ["canceled", "Connection canceled"],
    ["unavailable", "Instagram unavailable"],
  ] as const)("tells that it was refused: %s", async (failed, title) => {
    await show({ page: { kind: "SignedOut", store: null }, failed });
    expect(alerts()).toEqual([expect.stringContaining(title)]);
    expect(link("本人確認をやり直す")).toBe("/owner/signin");
    expect(screen.queryByText("Instagramでログイン中")).toBeNull();
  });

  it("asks to sign in, for the store whose page led there", async () => {
    await show({ page: { kind: "SignedOut", store: look } });
    expect(screen.getByText(FACTS.name)).toBeDefined();
    expect(link("Instagramでログイン")).toBe("/owner/signin");
  });

  it("verifies the store once, and shows that it does", async () => {
    const finish = hold(runOwnerCommandFn);
    await show({ page: claimable });
    await tap("本人確認する", "お店を確認中…");
    await finish("Verified");
    expect(sent()).toEqual([{ action: "verify" }]);
    expect(noticeText()).toBe("");
  });

  it("tells that the verification after the sign-in met another change", async () => {
    answer("Conflict");
    await show({ page: claimable, failed: "conflict" });
    expect(noticeText()).toBe(
      "本人確認できませんでした。もう一度お試しください。閉じる",
    );
    await tap("本人確認する");
    expect(noticeText()).toBe("ほかの人がお店の情報を更新しました再読み込み");
  });

  it("does not name a store that was withdrawn", async () => {
    await show({ page: { ...claimable, store: null } });
    expect(screen.getAllByText("@kissa.mizune")).toHaveLength(2);
    expect(screen.getByText("掲載をやめたお店")).toBeDefined();
  });

  it.each([
    ["Accepted", "管理者に知らせました閉じる"],
    ["TooManyReports", "続けて送れません。少し待ってお試しください。閉じる"],
    ["NotFound", "管理者に知らせられませんでした閉じる"],
  ])("tells an admin about the account of someone else: %s", async (kind, notice) => {
    vi.mocked(submitReportFn).mockResolvedValue({ kind } as never);
    await show({
      page: {
        kind: "NotClaimable",
        handle: "kissa.mizune",
        storeId: "s" as StoreId,
      },
    });
    expect(alerts()).toEqual([expect.stringContaining("Already verified")]);
    await tap("管理者に知らせる");
    expect(vi.mocked(submitReportFn).mock.calls).toEqual([
      [{ data: { storeId: "s", kind: "other" } }],
    ]);
    expect(noticeText()).toBe(notice);
  });
});

describe("the registration", () => {
  it("sends the facts that the owner has looked at", async () => {
    answer("Registered");
    await show({ page: unregistered });
    await tap("登録内容を確認");
    expect(screen.getByText("Instagram · @kissa.mizune")).toBeDefined();
    fireEvent.change(screen.getByRole("textbox", { name: "店名" }), {
      target: { value: "水音" },
    });
    await tap("登録する");
    expect(sent()).toEqual([
      { action: "register", facts: { ...FACTS, name: "水音" } },
    ]);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["InvalidName", "店名は"],
    ["AddressNotFound", "住所が見つかりません"],
    ["DirectoryUnavailable", "位置を確認できません"],
  ])("keeps what was typed after %s", async (kind, message) => {
    answer(kind);
    await show({ page: unregistered, task: "register" });
    fireEvent.change(screen.getByRole("textbox", { name: "店名" }), {
      target: { value: "水音" },
    });
    await tap("登録する");
    expect(alerts()).toEqual([expect.stringContaining(message)]);
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "店名" }).value,
    ).toBe("水音");
    expect(onLeave).not.toHaveBeenCalled();
    expect(noticeText()).toBe("");
  });

  it("tells that someone else published the store", async () => {
    answer("AlreadyPublished");
    await show({ page: unregistered, task: "register" });
    await tap("登録する");
    expect(noticeText()).toBe("ほかの人がお店の情報を更新しました再読み込み");
  });

  it("can be left without a change", async () => {
    await show({ page: unregistered, task: "register" });
    await tap("キャンセル");
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual([]);
  });
});

describe("the state of the store", () => {
  it.each([
    ["listed", ["閉店にする", "掲載をやめる", "本人確認を解除"]],
    ["closed", ["営業中に戻す", "掲載をやめる", "本人確認を解除"]],
    ["withdrawn", ["掲載を戻す", "本人確認を解除"]],
  ] as const)("decides what can be changed: %s", async (state, names) => {
    await show({ page: owned({ state }) });
    await tap(MENU);
    const sheet = screen.getByRole("dialog", { name: "掲載と本人確認" });
    expect(
      [...sheet.querySelectorAll("button")]
        .map(({ textContent }) => textContent)
        .filter((text) => text !== ""),
    ).toEqual(names);
    expect(screen.queryByRole("link", { name: "ページを見る" }) === null).toBe(
      state === "withdrawn",
    );
  });

  it.each([
    ["閉店にする", "閉店にする", "close"],
    ["掲載をやめる", "掲載をやめる", "withdraw"],
    ["本人確認を解除", "解除する", "unverify"],
  ])("is only changed once it is confirmed: %s", async (label, confirm, action) => {
    answer("Closed");
    await show();
    await tap(MENU, label, "キャンセル");
    expect(sent()).toEqual([]);
    await tap(MENU, label, confirm);
    expect(sent()).toEqual([{ ...opened, action }]);
  });

  it.each([
    ["close", "listed", ["閉店にする", "閉店にする"], "閉店 · 公式確認済み"],
    ["reopen", "closed", ["営業中に戻す"], "掲載中 · 公式確認済み"],
    [
      "withdraw",
      "listed",
      ["掲載をやめる", "掲載をやめる"],
      "掲載をやめた · 公式確認済み",
    ],
  ] as const)("shows the change at once: %s", async (_, state, names, shown) => {
    const finish = hold(runOwnerCommandFn);
    await show({ page: owned({ state }) });
    await tap(MENU, ...names);
    expect(screen.getByText(shown)).toBeDefined();
    await finish("NotClosable");
    expect(screen.queryByText(shown)).toBeNull();
    expect(noticeText()).toBe("この操作はできませんでした再読み込み");
  });

  it("does not show a review to the owner", async () => {
    await show({ page: owned({ awaitingReview: true }) });
    expect(screen.getByText("掲載中 · 公式確認済み")).toBeDefined();
  });

  it.each([
    ["VersionConflict", "ほかの人がお店の情報を更新しました再読み込み", 0],
    ["Forbidden", "本人確認が解除されました開き直す", 0],
    ["NotFound", "本人確認が解除されました開き直す", 0],
    ["SignedOut", "ログインの期限が切れました閉じる", 1],
    ["Restored", "", 1],
  ])("tells why it did not change: %s", async (kind, notice, loads) => {
    answer(kind);
    const router = await show({ page: owned({ state: "withdrawn" }) });
    const load = vi.spyOn(router, "invalidate");
    await tap("掲載を戻す");
    expect(noticeText()).toBe(notice);
    expect(load).toHaveBeenCalledTimes(loads);
  });

  it("opens the first screen again after a release on another device", async () => {
    answer("Forbidden");
    await show({ task: "edit" });
    await tap("保存する", "開き直す");
    expect(onReopen).toHaveBeenCalledTimes(1);
  });

  it("tells of a failure", async () => {
    vi.mocked(runOwnerCommandFn).mockRejectedValue(new Error("offline"));
    await show({ page: owned({ state: "withdrawn" }) });
    await tap("掲載を戻す");
    expect(noticeText()).toBe("お店を更新できませんでした再読み込み");
  });
});

it("saves the facts as of the version that is open", async () => {
  answer("Updated");
  await show();
  await tap(/^基本情報を編集/);
  await tap("保存する");
  expect(sent()).toEqual([{ ...opened, action: "edit", facts: FACTS }]);
  expect(onLeave).toHaveBeenCalledTimes(1);
});

describe("the focus", () => {
  const title = () => document.activeElement?.textContent;
  const press = async (...names: (string | RegExp)[]) => {
    for (const name of names) {
      await act(async () => {
        button(name).focus();
        button(name).click();
      });
    }
  };
  const OPEN = /^基本情報を編集/;

  it("goes to the title of each step, and back", async () => {
    await show();
    await press(OPEN);
    expect(title()).toBe("Edit details");
    await press("キャンセル");
    expect(title()).toBe(FACTS.name);
    await press(PHOTO);
    expect(title()).toBe("Preview photo");
  });

  it("goes to the title when the photo is taken away", async () => {
    answer("Updated");
    await show({ page: owned({ photoUrl: "/images/p" }), task: "photo" });
    await press("写真を外す");
    expect(title()).toBe("Preview photo");
  });

  it.each([
    [
      "the registration",
      unregistered,
      ["登録内容を確認", "登録する"],
      "Registered",
      owned(),
      FACTS.name,
    ],
    [
      "the verification",
      claimable,
      ["本人確認する"],
      "Verified",
      owned(),
      FACTS.name,
    ],
    [
      "the release",
      owned(),
      [MENU, "本人確認を解除", "解除する"],
      "Released",
      claimable,
      "Owner verification",
    ],
    [
      "coming back",
      owned({ state: "withdrawn" }),
      ["掲載を戻す"],
      "Restored",
      owned({ version: 4 }),
      FACTS.name,
    ],
  ] as const)("goes to the title after %s", async (_, page, names, kind, next, expected) => {
    answer(kind);
    const router = await show({ page });
    vi.spyOn(router, "invalidate").mockImplementation(async () =>
      loadAgain(next),
    );
    await press(...names);
    expect(title()).toBe(expected);
  });

  it.each([
    ["VersionConflict", "再読み込み"],
    ["Forbidden", "開き直す"],
  ])("goes to the title when a notice is answered: %s", async (kind, label) => {
    answer(kind);
    await show({ page: owned({ state: "withdrawn" }) });
    await press("掲載を戻す", label);
    expect(title()).toBe(FACTS.name);
  });

  it("goes to the title when what was told to an admin is closed", async () => {
    vi.mocked(submitReportFn).mockResolvedValue({ kind: "Accepted" } as never);
    await show({
      page: {
        kind: "NotClaimable",
        handle: "kissa.mizune",
        storeId: "s" as StoreId,
      },
    });
    await press("管理者に知らせる");
    expect(document.activeElement).toBe(button("管理者に知らせる"));
    await press("閉じる");
    expect(title()).toBe("Owner verification");
  });
});

describe("a conflict right after the sign-in", () => {
  it("is not told after a release that went well", async () => {
    answer("Verified");
    const router = await show({ page: claimable, failed: "conflict" });
    expect(onTold).toHaveBeenCalledTimes(1);
    const load = vi.spyOn(router, "invalidate");
    load.mockImplementation(async () => loadAgain(owned()));
    await tap("本人確認する");
    answer("Released");
    load.mockImplementation(async () => loadAgain(claimable));
    await tap(MENU, "本人確認を解除", "解除する");
    expect(screen.getByText("本人確認前")).toBeDefined();
    expect(noticeText()).toBe("");
  });

  it("is not told where the store was verified after all", async () => {
    answer("Released");
    const router = await show({ failed: "conflict" });
    vi.spyOn(router, "invalidate").mockImplementation(async () =>
      loadAgain(claimable),
    );
    await tap(MENU, "本人確認を解除", "解除する");
    expect(noticeText()).toBe("");
  });
});

it("registers what an admin corrected in the meantime", async () => {
  answer("Conflict");
  const router = await show({ page: unregistered, task: "register" });
  vi.spyOn(router, "invalidate").mockImplementation(async () =>
    loadAgain({
      ...unregistered,
      registration: { ...registration, name: "水音 改" },
    }),
  );
  await tap("登録する", "再読み込み", "登録する");
  expect(sent().at(-1)).toEqual({
    action: "register",
    facts: { ...FACTS, name: "水音 改" },
  });
});

it.each([
  "edit",
  "photo",
] as const)("leads back to the store from outside: %s", async (task) => {
  await show({ task });
  expect(link("お店へ")).toBe("/owner");
});

describe("the photo", () => {
  const PICTURE = "喫茶 水音の写真";
  const small = new Blob(["small"], { type: "image/jpeg" });
  const choose = () =>
    act(async () => {
      fireEvent.change(screen.getByLabelText("写真のファイル"), {
        target: { files: [new File(["large"], "photo.heic")] },
      });
    });

  it("is shown at once, and sent in a smaller size", async () => {
    vi.mocked(shrinkPhoto).mockResolvedValue(small);
    const finish = hold(uploadPhotoFn);
    await show();
    await tap(PHOTO);
    await choose();
    expect(screen.getByAltText(PICTURE).getAttribute("src")).toMatch(/^blob:/);
    await choose();
    await finish("Updated");
    const [[options], ...more] = vi.mocked(uploadPhotoFn).mock.calls as [
      [{ data: FormData }],
    ];
    expect(more).toEqual([]);
    expect(options.data.get("storeId")).toBe("s");
    expect(options.data.get("version")).toBe("3");
    expect((options.data.get("photo") as Blob).size).toBe(small.size);
  });

  it("stays when the browser can't read the file", async () => {
    vi.mocked(shrinkPhoto).mockResolvedValue(null);
    await show({ page: owned({ photoUrl: "/images/p" }), task: "photo" });
    await choose();
    expect(uploadPhotoFn).not.toHaveBeenCalled();
    expect(noticeText()).toBe("画像の形式やサイズを確認してください閉じる");
    expect(screen.getByAltText(PICTURE).getAttribute("src")).toBe("/images/p");
  });

  it("comes back when the server refuses the new one", async () => {
    vi.mocked(shrinkPhoto).mockResolvedValue(small);
    vi.mocked(uploadPhotoFn).mockResolvedValue({ kind: "InvalidImage" });
    await show({ page: owned({ photoUrl: "/images/p" }), task: "photo" });
    await choose();
    expect(noticeText()).toBe("画像の形式やサイズを確認してください閉じる");
    expect(screen.getByAltText(PICTURE).getAttribute("src")).toBe("/images/p");
  });

  it("is taken away at once", async () => {
    const finish = hold(runOwnerCommandFn);
    await show({ page: owned({ photoUrl: "/images/p" }), task: "photo" });
    await tap("写真を外す");
    expect(screen.queryByAltText(PICTURE)).toBeNull();
    await finish("Updated");
    expect(sent()).toEqual([{ ...opened, action: "removePhoto" }]);
  });
});

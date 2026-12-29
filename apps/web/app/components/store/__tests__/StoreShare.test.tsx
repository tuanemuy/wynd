import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { type SharedStore, StoreShare } from "../StoreShare";

const URL_TO_SEND = "https://wynd.example/stores/1";
const store: SharedStore = {
  name: "喫茶 水音",
  category: "cafe",
  address: "京都府京都市中京区木屋町三条12",
  location: { lat: 35.0089, lng: 135.7663 },
  iconUrl: null,
  photoUrl: null,
  closed: false,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(navigator: object, shown: Partial<SharedStore> = {}) {
  vi.stubGlobal("navigator", navigator);
  render(<StoreShare store={{ ...store, ...shown }} url={URL_TO_SEND} />);
  fireEvent.click(screen.getByRole("button", { name: "お店を共有" }));
}
const button = (name: string) => screen.getByRole("button", { name });
const isOpen = () => screen.queryByText("リンクをコピー") !== null;

it("shows the map with the area for a store without a photo", () => {
  open({});
  const preview = screen.getByRole("region", { name: "共有プレビュー" });
  expect(preview.textContent).toContain(
    "カフェ・スイーツ · 京都市中京区 木屋町三条",
  );
  expect(preview.textContent).not.toContain("閉店");
  expect(document.querySelector("img")).toBeNull();
});

it("tells that a store without a photo is closed", () => {
  open({}, { closed: true });
  expect(
    screen.getByRole("region", { name: "共有プレビュー" }).textContent,
  ).toContain("閉店 · カフェ・スイーツ");
});

it("shows the photo of a store that has one", () => {
  open({}, { photoUrl: "/images/p" });
  expect(screen.queryByRole("region", { name: "共有プレビュー" })).toBeNull();
  expect(document.querySelector("img")?.getAttribute("src")).toBe("/images/p");
  expect(screen.getByText("掲載中")).toBeTruthy();
});

it("opens the share menu of the device with the link", async () => {
  const share = vi.fn(async () => {});
  open({ share });
  fireEvent.click(button("共有メニューを開く"));
  await waitFor(() => expect(isOpen()).toBe(false));
  expect(share.mock.calls).toEqual([[{ title: store.name, url: URL_TO_SEND }]]);
});

it("goes back to the page when the user leaves the share menu", async () => {
  open({
    share: async () => {
      throw new DOMException("left", "AbortError");
    },
  });
  fireEvent.click(button("共有メニューを開く"));
  await waitFor(() => expect(isOpen()).toBe(false));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("opens one share menu when it is asked for twice", async () => {
  let finish = () => {};
  const share = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    )
    .mockRejectedValue(new DOMException("open", "InvalidStateError"));
  open({ share });
  fireEvent.click(button("共有メニューを開く"));
  fireEvent.click(button("共有メニューを開く"));
  expect(share).toHaveBeenCalledTimes(1);
  finish();
  await waitFor(() => expect(isOpen()).toBe(false));
  expect(screen.queryByRole("alert")).toBeNull();

  fireEvent.click(button("お店を共有"));
  fireEvent.click(button("共有メニューを開く"));
  expect(share).toHaveBeenCalledTimes(2);
});

it("says so when the share menu does not open", async () => {
  open({
    share: async () => {
      throw new DOMException("no", "NotAllowedError");
    },
  });
  fireEvent.click(button("共有メニューを開く"));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "共有メニューを開けませんでした",
  );
  expect(isOpen()).toBe(true);
});

it("copies the link where there is no share menu, and says so", async () => {
  const writeText = vi.fn(async () => {});
  open({ clipboard: { writeText } });
  expect(screen.queryByText("共有メニューを開く")).toBeNull();
  fireEvent.click(button("リンクをコピー"));

  expect(await screen.findByText("リンクをコピーしました")).toBeTruthy();
  expect(isOpen()).toBe(false);
  expect(writeText.mock.calls).toEqual([[URL_TO_SEND]]);

  fireEvent.click(button("閉じる"));
  expect(screen.queryByText("リンクをコピーしました")).toBeNull();
});

it.each([
  [{}],
  [
    {
      clipboard: {
        writeText: async () => {
          throw new Error("denied");
        },
      },
    },
  ],
])("shows the link when it can't be copied", async (navigator) => {
  open(navigator);
  fireEvent.click(button("リンクをコピー"));
  expect((await screen.findByRole("alert")).textContent).toContain(URL_TO_SEND);
});

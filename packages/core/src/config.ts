import type { AppConfig } from "@repo/core/application/di/types";

export const content: Omit<AppConfig, "appUrl"> = {
  siteName: "wynd",
  defaultTitle: "wynd",
  defaultDescription:
    "街の店を地図と一覧で探し、それぞれのSNSでフォローするアプリ。",
  themeColor: "#ffffff",
  // twitterHandle: "@example",
};

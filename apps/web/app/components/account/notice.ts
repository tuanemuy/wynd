import type { Notice } from "@/components/bookmark/notice";

export const ALREADY_LOGGED_IN: Notice = {
  message: "すでにログインしています",
  action: "close",
};
export const LOGIN_FAILED: Notice = {
  message: "通信できません。もう一度お試しください。",
  action: "close",
};
export const LOGOUT_FAILED: Notice = {
  message: "ログアウトできませんでした",
  action: "close",
};

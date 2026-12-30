# 根拠

| AC | 満たす箇所 | 確かめた結果 |
| --- | --- | --- |
| AC1 | `components/privacy/PrivacyPolicy` | 下書きの本文とスクリプトで照合し、差は未定の2点とリンクの記法だけ。画面は未観測 |
| AC2 | `routes/privacy.tsx` | ビルドしたWorkerへのCookie無しのHTTPで200、題名、`h1` が1つ、`h2` が13。E2Eは未実行 |
| AC3 | `account/Account` | component testが、ログインしている・いないの両方でリンク先を固定。開いて戻る動きは未観測 |
| AC4 | `components/privacy/PrivacyPolicy` | 保存: `adapters/d1/schema.ts`、`cleanUpAccountTokens.ts`。引き継ぎ: `completeLogin.ts`。送信: `cloudflare/mailer.ts`。Cookieとローカルストレージ: `presentation/viewer.ts`、`presentation/owner.ts`、`explore/lastRange.ts`、`account/loginRequest.ts`。位置情報: `explore/range.ts`、`explore/currentLocation.ts` |
| AC5 | `components/privacy/PrivacyPolicy` | component test |
| AC6 | `docs/runtime_cloudflare.md` の手順7と10 | 本文に2点の記述も目印も無い。手順は差分で確認 |
| AC7 | `spec/pages/index.md`、`docs/meta_app.md` の手順4 | 差分で確認 |
| AC8 | `routes/privacy.tsx` | 未観測 |

## 変更が届く箇所

| 箇所 | 確かめ方 |
| --- | --- |
| `BackBar` を使う `/visits` | ビルドしたWorkerの `/visits` のHTMLで、戻るリンク（「保存へ」、`/saves`）から見出しまでが変更の前後で同じ |
| `Account` を使う `/account` | `Account.test.tsx` |
| `renderInRouter` を使うテスト | `pnpm test:unit` |
| `routeTree.gen.ts` | `pnpm build` が生成し直したものと同じ |

## 変異

- アカウント画面のリンク先を変えると、`leads to the privacy policy` の2件が赤
- フォームのURLを変える、または `target` を消すと、`opens the contact form in a new tab` が赤

## 自動検証

`pnpm typecheck`・`pnpm lint`・`pnpm format:check`・`pnpm check:testcases`・`pnpm test:unit`・`pnpm build` が通る。

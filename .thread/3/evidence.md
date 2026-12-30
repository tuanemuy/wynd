# 根拠

| AC | 満たす箇所 | 確かめた結果 |
| --- | --- | --- |
| AC1 | `components/privacy/PrivacyPolicy` | 下書きの本文とスクリプトで照合し、差は未定の2点とリンクの記法だけ。画面に前文と13の条が出る |
| AC2 | `routes/privacy.tsx` | `e2e/account/account.spec.ts` の `the privacy policy opens …` |
| AC3 | `account/Account` | component testが、ログインしている・いないの両方でリンク先を固定。ログインしている・いないの両方で、4つの幅のそれぞれで開き、「戻る」で `/account` に戻る |
| AC4 | `components/privacy/PrivacyPolicy` | 保存: `adapters/d1/schema.ts`、`cleanUpAccountTokens.ts`。引き継ぎ: `completeLogin.ts`。送信: `cloudflare/mailer.ts`。Cookieとローカルストレージ: `presentation/viewer.ts`、`presentation/owner.ts`、`explore/lastRange.ts`、`account/loginRequest.ts`。位置情報: `explore/range.ts`、`explore/currentLocation.ts` |
| AC5 | `components/privacy/PrivacyPolicy` | component test。ブラウザで押すと新しいタブが開き、その要求が `www.suiro.ink` に向かう。フォームの画面は、環境のネットワークの制限で開けず未観測 |
| AC6 | `docs/runtime_cloudflare.md` の手順7と10 | 画面の本文に2点の記述も目印も無い。手順は差分で確認 |
| AC7 | `spec/pages/index.md`、`docs/meta_app.md` の手順4 | 差分で確認 |
| AC8 | `routes/privacy.tsx` | 4つの幅で横に切れず、`/privacy` の操作は44px以上。同じE2Eが固定 |

## 変更が届く箇所

| 箇所 | 確かめ方 |
| --- | --- |
| `BackBar` を使う `/visits` | ビルドしたWorkerの `/visits` のHTMLで、戻るリンク（「保存へ」、`/saves`）から見出しまでが変更の前後で同じ。記録がある・ないの両方を4つの幅で観測 |
| `Account` を使う `/account` | `Account.test.tsx`、`e2e/account/account.spec.ts`。ログインしている・いないの両方を4つの幅で観測 |
| `renderInRouter` を使うテスト | `pnpm test:unit` |
| `routeTree.gen.ts` | `pnpm build` が生成し直したものと同じ |

## 画面の観測

ビルドしたWorkerを `wrangler dev` で動かし、種データとChromeで、幅375・390・768・1280、高さ851で見た。ログインは `/dev/mails` のリンクで行った。

| 観測 | 期待 | 実際 |
| --- | --- | --- |
| `/privacy` を直接開く | 200。戻る先は「アカウントへ」 | 期待どおり |
| `/privacy` の終わりまで送る | 最後の行がナビゲーションに隠れない | 期待どおり |
| 第13条 | 項目の名前と内容が組で読める | 「連絡先」とリンクが離れて見えたため、行の間隔をほかの項目とそろえた。直した後は期待どおり |
| 第13条のリンクにキーボードでフォーカスする | 枠が前後の文字に重ならない | 押せる範囲に付いた枠が前後の行に重なったため、枠を文字の周りに付けた。直した後は期待どおり |
| 第13条のリンクの押せる範囲 | 高さ44pxのどこを押してもリンクに当たる | 前後の行の文字が範囲の端に重なって当たらなかったため、リンクを手前に出した。直した後は、横の4か所で測って4つの幅とも44px |
| `/account` のリンク | 「店舗ページを編集」の下に出る | 期待どおり |
| `/visits` | 戻るボタンと題名の並びが崩れない | 期待どおり |

比べた既存の画面は `/account` と `/visits`。

## 変異

- アカウント画面のリンク先を変えると、`leads to the privacy policy` の2件が赤
- `/privacy` の `BackBar` の `to` を `/saves` に変えると、`the privacy policy opens …` が `toHaveURL` で赤
- お問い合わせのリンクの `min-h-11` を消すと、`the privacy policy opens …` が `too small` で赤
- お問い合わせのリンクの `relative` を消すと、`the privacy policy opens …` が `intercepts pointer events` で赤
- フォームのURLを変える、または `target` を消すと、`opens the contact form in a new tab` が赤

## 自動検証

`pnpm typecheck`・`pnpm lint`・`pnpm format:check`・`pnpm check:testcases`・`pnpm test:unit`・`pnpm build`・`pnpm test:e2e` が通る。

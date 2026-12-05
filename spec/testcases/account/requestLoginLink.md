# requestLoginLink

定義: [usecases/account.md#requestLoginLink](../../usecases/account.md#requestloginlink)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-requestLoginLink-01 | `a@example.com` のアカウントはない。今は 2026-12-05T10:00:00Z | `requestLoginLink({ kind: "visitor" }, " A@Example.com ")` | `Sent`。`Mailer.sendLoginLink` が `a@example.com` あてに 1 回呼ばれ、渡したURLはトークン t を載せたログインを完了するURL。`LoginLinkRepository.find(TokenGenerator.hash(t))` は `email: "a@example.com"`、`requestedAt` 10:00:00Z、`expiresAt` 10:15:00Z、`pending` のリンク（`Email` の生成、`LoginLink.issue`） |
| TC-account-requestLoginLink-02 | `a@example.com` のアカウント M がある。端末は匿名の利用者 G | `requestLoginLink({ kind: "guest", userId: G }, "a@example.com")` | `Sent`（-01 と同じ結果の種類）。`a@example.com` あてにメールを送り、`pending` のリンクを保存する |
| TC-account-requestLoginLink-03 | 端末は匿名の利用者 G | `requestLoginLink({ kind: "guest", userId: G }, "a@example")` | `InvalidEmail`。`Mailer.sendLoginLink` を呼ばず、リンクを保存しない |
| TC-account-requestLoginLink-04 | 端末はアカウント M（`a@example.com`）でログインしている | `requestLoginLink({ kind: "member", userId: M, email: "a@example.com", admin: null }, "b@example.com")` | `AlreadyMember`。`Mailer.sendLoginLink` を呼ばず、リンクを保存しない |
| TC-account-requestLoginLink-05 | `TokenGenerator.generate` がトークン t を返す。`Mailer.sendLoginLink` が `MailUnavailable` を返す。今は 2026-12-05T10:00:00Z | `requestLoginLink({ kind: "visitor" }, "a@example.com")` | `MailUnavailable`。`LoginLinkRepository.find(TokenGenerator.hash(t))` は `pending`、`expiresAt` 10:15:00Z のリンクのまま残る（F4 の失敗時の扱い） |

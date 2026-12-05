# resolveViewer

定義: [usecases/account.md#resolveViewer](../../usecases/account.md#resolveviewer)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-resolveViewer-01 | 端末に利用者のトークンがない | `resolveViewer(null)` | `{ kind: "visitor" }` |
| TC-account-resolveViewer-02 | 2026-12-05T10:00:00Z に `startGuest` で匿名の利用者 G とトークン T を作った。今は 2026-12-05T10:05:00Z | `resolveViewer(T)` | `{ kind: "guest", userId: G }` |
| TC-account-resolveViewer-03 | アカウント M（`email: "a@example.com"`, `role: "member"`）のセッションのトークン T（`expiresAt` 2027-12-05T10:00:00Z）。今は 2026-12-05T10:00:00Z | `resolveViewer(T)` | `{ kind: "member", userId: M, email: "a@example.com", admin: null }` |
| TC-account-resolveViewer-04 | アカウント A（`email: "ops@example.com"`, `role: "admin"`）のセッションのトークン T（期限内） | `resolveViewer(T)` | `{ kind: "member", userId: A, email: "ops@example.com", admin: { userId: A } }`（`User.adminActor`） |
| TC-account-resolveViewer-05 | 匿名の利用者 G のセッションのトークン T（`expiresAt` 2026-12-05T10:00:00Z）。今は 2026-12-06T09:00:00Z | `resolveViewer(T)` | `{ kind: "visitor" }`（`Session.isActive`。F5 の期限切れのトークン） |
| TC-account-resolveViewer-06 | `signInOwner` で作った店の人のセッションのトークン TO（期限内） | `resolveViewer(TO)` | `{ kind: "visitor" }` |

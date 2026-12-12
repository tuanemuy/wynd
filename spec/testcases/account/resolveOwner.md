# resolveOwner

定義: [usecases/account.md#resolveOwner](../../usecases/account.md#resolveowner)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-resolveOwner-01 | 端末に店の人のトークンがない | `resolveOwner(null)` | `null` |
| TC-account-resolveOwner-02 | 2026-12-05T10:00:00Z に `signInOwner` で、店の人 O（`handle: "kissa_tsuki"`）のトークン T を作った。今は 2026-12-05T12:00:00Z | `resolveOwner(T)` | `signInOwner` が返したのと同じ `OwnerActor` |
| TC-account-resolveOwner-03 | -02 と同じ T。今は 2026-12-05T22:30:00Z | `resolveOwner(T)` | `null`（`OwnerSession.isActive`。F5 の期限切れのトークン） |
| TC-account-resolveOwner-04 | `startGuest` で作った匿名の利用者のトークン TG | `resolveOwner(TG)` | `null`（`OwnerSessionRepository` に TG のセッションはない） |

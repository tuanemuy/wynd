# signInOwner

定義: [usecases/account.md#signInOwner](../../usecases/account.md#signinowner)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-signInOwner-01 | 今は 2026-12-05T10:00:00Z。`OwnerIdentityProvider.exchange("instagram", "c1")` が `{ identity: { provider: "instagram", accountId: "17841400000000001" }, handle: "kissa_tsuki", eligible: true }` を返す | `signInOwner("instagram", "c1", "st1", "st1")` | `SignedIn`（トークン T、`OwnerActor { identity: { provider: "instagram", accountId: "17841400000000001" }, handle: "kissa_tsuki" }`）。`SessionRepository.find(hash(T))` は `subject: { kind: "owner" }`、`expiresAt` 2026-12-05T22:00:00Z のセッション（`Session.issueForOwner`）。`resolveOwner(T)` は同じ `OwnerActor` |
| TC-account-signInOwner-02 | `exchange("instagram", "c1")` が `eligible: false`（プロアカウントではない）の結果を返す | `signInOwner("instagram", "c1", "st1", "st1")` | `NotEligible`。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-03 | 店の人がInstagramで連携の許可をやめ、コードなしで戻ってきた | `signInOwner("instagram", null, "st1", "st1")` | `SignInDenied`。`OwnerIdentityProvider.exchange` を呼ばない。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-04 | `exchange("instagram", "c1")` が `ProviderUnavailable` を返す | `signInOwner("instagram", "c1", "st1", "st1")` | `ProviderUnavailable`。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-05 | `exchange("instagram", "c-used")` が `SignInDenied`（使用済みのコード）を返す | `signInOwner("instagram", "c-used", "st1", "st1")` | `SignInDenied`。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-06 | 端末に持たせた `state` は `"st1"` | `signInOwner("instagram", "c1", "st-other", "st1")` | `SignInDenied`。`exchange` を呼ばない。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-07 | 端末に `state` を持っていない | `signInOwner("instagram", "c1", "st1", null)` | `SignInDenied`。`exchange` を呼ばない。トークンを返さず、セッションを作らない |

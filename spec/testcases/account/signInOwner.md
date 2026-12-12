# signInOwner

定義: [usecases/account.md#signInOwner](../../usecases/account.md#signinowner)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-signInOwner-01 | 今は 2026-12-05T10:00:00Z。`OwnerIdentityProvider.exchange("instagram", { kind: "code", code: "c1" })` が `{ identity: { provider: "instagram", accountId: "17841400000000001" }, handle: "kissa_tsuki", professional: true }` を返す | `signInOwner("instagram", { kind: "code", code: "c1" }, "st1", "st1")` | `SignedIn`（トークン T、`OwnerActor { identity: { provider: "instagram", accountId: "17841400000000001" }, handle: "kissa_tsuki" }`）。`OwnerSessionRepository.find(hash(T))` は `expiresAt: 2026-12-05T22:00:00Z` の店の人のセッション（`OwnerSession.issue`）。`resolveOwner(T)` は同じ `OwnerActor` |
| TC-account-signInOwner-02 | `exchange("instagram", { kind: "code", code: "c1" })` が `professional: false`（プロアカウントではない）の結果を返す | `signInOwner("instagram", { kind: "code", code: "c1" }, "st1", "st1")` | `NotEligible`（`OwnerSession.issue`）。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-03 | 店の人がInstagramで連携の許可をやめて戻ってきた。`exchange("instagram", { kind: "error", error: "access_denied" })` が `SignInDenied` を返す | `signInOwner("instagram", { kind: "error", error: "access_denied" }, "st1", "st1")` | `SignInDenied`。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-04 | `exchange("instagram", { kind: "code", code: "c1" })` が `ProviderUnavailable` を返す | `signInOwner("instagram", { kind: "code", code: "c1" }, "st1", "st1")` | `ProviderUnavailable`。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-06 | 端末に持たせた `state` は `"st1"` | `signInOwner("instagram", { kind: "code", code: "c1" }, "st-other", "st1")` | `SignInDenied`。`exchange` を呼ばない。トークンを返さず、セッションを作らない |
| TC-account-signInOwner-09 | Instagramがプロアカウントでないことを理由にログインを断って戻ってきた。`exchange("instagram", { kind: "error", error: "not_professional" })` が `NotProfessional` を返す | `signInOwner("instagram", { kind: "error", error: "not_professional" }, "st1", "st1")` | `NotEligible`。トークンを返さず、セッションを作らない |

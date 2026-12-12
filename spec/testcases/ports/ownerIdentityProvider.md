# OwnerIdentityProvider

定義: [domains/account.md#OwnerIdentityProvider](../../domains/account.md#owneridentityprovider)。各行をアダプターとテスト用の偽物のそれぞれで実行する

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-ownerIdentityProvider-01 | なし | `authorizationUrl("instagram", "s-123")` | URLとして解釈できる文字列を返し、その中に `s-123` を含む |
| TC-ports-ownerIdentityProvider-02 | Instagram のビジネスアカウント（アカウント名 "Cafe_Wynd"）がログインと連携を許可して得たコード c1 | `exchange("instagram", { kind: "code", code: c1 })` | `OwnerSignInResult` を返す。`identity.provider` が "instagram"、`identity.accountId` がそのアカウントの ID、`handle` が "cafe_wynd"、`professional` が `true` |
| TC-ports-ownerIdentityProvider-03 | Instagram のクリエイターアカウントがログインと連携を許可して得たコード c1 | `exchange("instagram", { kind: "code", code: c1 })` | `professional` が `true` の `OwnerSignInResult` を返す |
| TC-ports-ownerIdentityProvider-04 | Instagram の個人アカウントがログインと連携を許可して得たコード c1 | `exchange("instagram", { kind: "code", code: c1 })` | `professional` が `false` の `OwnerSignInResult` を返す |
| TC-ports-ownerIdentityProvider-05 | 同じ Instagram のアカウントが 2 回ログインして得たコード c1・c2。2 回の間にアカウント名を "Cafe_Wynd" から "cafe_wynd_tokyo" に変えた | `exchange("instagram", { kind: "code", code: c1 })` と `exchange("instagram", { kind: "code", code: c2 })` | 2 つの `identity` が等しい。`handle` は順に "cafe_wynd"、"cafe_wynd_tokyo" |
| TC-ports-ownerIdentityProvider-06 | SNSに届く | `exchange("instagram", { kind: "code", code: "invalid-code" })`（SNSが発行していないコード） | `SignInDenied` を返す |
| TC-ports-ownerIdentityProvider-07 | SNSに届かない | `exchange("instagram", { kind: "code", code: c1 })` | 例外を投げず、`ProviderUnavailable` を返す |
| TC-ports-ownerIdentityProvider-08 | Instagram のビジネスアカウントが許可して得たコード c1 を、`exchange("instagram", { kind: "code", code: c1 })` で一度使ってある | `exchange("instagram", { kind: "code", code: c1 })` | `SignInDenied` を返す |
| TC-ports-ownerIdentityProvider-09 | Instagram のビジネスアカウントが許可して得たコード c1 の期限が切れている | `exchange("instagram", { kind: "code", code: c1 })` | `SignInDenied` を返す |
| TC-ports-ownerIdentityProvider-10 | 別の連携（このアダプターと異なるアプリの設定）で得たコード c1 | `exchange("instagram", { kind: "code", code: c1 })` | `SignInDenied` を返す |
| TC-ports-ownerIdentityProvider-11 | Instagram の個人アカウントがログインを試み、SNSがプロアカウントでないことを理由に断って戻ってきた `error` e1 | `exchange("instagram", { kind: "error", error: e1 })` | `NotProfessional` を返す |
| TC-ports-ownerIdentityProvider-12 | 店の人が連携の許可の画面でやめて、SNSから戻ってきた `error` e2 | `exchange("instagram", { kind: "error", error: e2 })` | `SignInDenied` を返す |

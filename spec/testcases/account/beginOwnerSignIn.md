# beginOwnerSignIn

定義: [usecases/account.md#beginOwnerSignIn](../../usecases/account.md#beginownersignin)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-beginOwnerSignIn-01 | `TokenGenerator.generate` がトークン s を返す | `beginOwnerSignIn("instagram")` | `state: s` と、`OwnerIdentityProvider.authorizationUrl("instagram", s)` と同じURLを返す。セッションを作らない |

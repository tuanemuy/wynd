# verifyOwnerStore

[usecases/store.md#verifyOwnerStore](../../usecases/store.md#verifyownerstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-verifyOwnerStore-01 | リンク `instagram:minato_coffee` を持つ、レビュー待ちの掲載中の店 S（`version: 2`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `Verified`（S.id）。`StoreRepository.findById(S.id)` は掲載中・レビュー済みで、本人確認の `identity` は `instagram` の `1001`、`linkKey` は `instagram:minato_coffee`、`photoKey` は `null`、`version` は 3 |
| TC-store-verifyOwnerStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_new`）。X の本人確認（`photoKey` K）を持つ、リンク `instagram:minato_coffee` の掲載中の店 S（`version: 3`） | `verifyOwnerStore(X)` | `Verified`（S.id）。S の本人確認は X のもので、`photoKey` は K のまま、`version` は 3 のまま（`OwnerStoreFinder.find` の `owned`） |
| TC-store-verifyOwnerStore-03 | リンク `instagram:minato_coffee` を持つ確認待ちの店 S。店の人 X（`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `Unregistered`。S は確認待ちのまま |
| TC-store-verifyOwnerStore-05 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）の本人確認を持つ、リンク `instagram:minato_coffee` の掲載中の店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `NotClaimable`（S.id）。S の本人確認は Y のまま（`Store.isClaimableBy`） |
| TC-store-verifyOwnerStore-06 | リンク `instagram:minato_coffee` を持つ、本人確認のない掲載をやめた店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `Verified`（S.id）。S の本人確認は X のもので、S は掲載をやめたのまま |
| TC-store-verifyOwnerStore-07 | リンク `instagram:minato_coffee` を持つ、本人確認のない掲載中の店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | X が `verifyOwnerStore(X)` を 2 つ同時に呼ぶ | どちらも `Verified`（S.id）。S の本人確認は X のもの。`StoreRepository.findByOwner(X の OwnerIdentity)` は S（F2 の失敗時の扱い。後に並んだ方は先に持たせた本人確認を読む） |
| TC-store-verifyOwnerStore-09 | リンク `instagram:minato_coffee` を持つ、本人確認のない掲載中の店 S（店名「Minato」、`version: 2`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）。管理者の `editStoreFacts(admin, S.id, version: 2, name: "港珈琲", …)` と X の `verifyOwnerStore(X)` が同時に動き、`editStoreFacts` が先に確定する | `verifyOwnerStore(X)` | `Verified`（S.id）。`editStoreFacts` は `Updated`。S の店名は「港珈琲」、本人確認は X のもので、`version` は 4（F2 の失敗時の扱い。本人確認は直した後の店を読む） |

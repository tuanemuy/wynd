# verifyOwnerStore

[usecases/store.md#verifyOwnerStore](../../usecases/store.md#verifyownerstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-verifyOwnerStore-01 | リンク `instagram:minato_coffee` を持つ、本人確認していないレビュー待ちの掲載中の店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）。今は T | `verifyOwnerStore(X)` | `Verified`（S.id）。`StoreRepository.findById(S.id)` は掲載中・レビュー済みで、本人確認の `owner` は `instagram` の `1001`、`verifiedAt` は T、`photoKey` は `null` |
| TC-store-verifyOwnerStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_new`）。X で本人確認した掲載中の店 S（リンク `instagram:minato_coffee`、`verifiedAt` T0、`photoKey` K） | `verifyOwnerStore(X)` | `Verified`（S.id）。S の本人確認は `verifiedAt` T0・`photoKey` K のまま（F2 の失敗時の扱い） |
| TC-store-verifyOwnerStore-03 | リンク `instagram:minato_coffee` を持つ確認待ちの店 S。店の人 X（`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `NotRegistered`。S は確認待ちのまま |
| TC-store-verifyOwnerStore-04 | リンク `instagram:minato_coffee` を持つ店がない。店の人 X（`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `NotRegistered`。`StoreRepository.findByLinkKey("instagram:minato_coffee")` は `null` のまま |
| TC-store-verifyOwnerStore-05 | リンク `instagram:minato_coffee` を持つ掲載中の店 S を、店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が本人確認している。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `NotClaimable`。S の本人確認の `owner` は Y のまま（`Store.isClaimableBy`） |
| TC-store-verifyOwnerStore-06 | リンク `instagram:minato_coffee` を持ち、本人確認を解除した掲載をやめた店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`） | `verifyOwnerStore(X)` | `Verified`（S.id）。S は X で本人確認し、掲載をやめたのまま |
| TC-store-verifyOwnerStore-07 | リンク `instagram:minato_coffee` を持つ、本人確認していない掲載中の店 S。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）。X の `verifyOwnerStore` が S を読んだ後、確定する前に、ほかの書き込みが S の `version` を進める。やり直しでは S を読み直した後にぶつからない | `verifyOwnerStore(X)` | `Verified`（S.id）。S は X で本人確認し、ほかの書き込みの変更も残る |
| TC-store-verifyOwnerStore-08 | 07 と同じ店 S と店の人 X。X の `verifyOwnerStore` が確定しようとするたびに、その前にほかの書き込みが S の `version` を進める | `verifyOwnerStore(X)` | `Conflict`。S は X で本人確認していない |

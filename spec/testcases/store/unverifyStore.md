# unverifyStore

[usecases/store.md#unverifyStore](../../usecases/store.md#unverifystore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-unverifyStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した、`photoKey` K の掲載をやめた店 S（`version: 4`） | `unverifyStore(X, S.id, version: 4)` | `Unverified`。`StoreRepository.findById(S.id)` は本人確認していない掲載をやめた店で、`version` は 5。`StoreRepository.isImageReferenced(K)` は `false`。`StoreRepository.findVerifiedByOwner(X の OwnerIdentity)` は `null` |
| TC-store-unverifyStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）が本人確認した、リンク `instagram:minato_coffee` を持つ掲載中の店 S（`version: 2`） | `unverifyStore(X, S.id, version: 2)` の後、`findOwnerStore(X)` | `unverifyStore` は `Unverified`。`findOwnerStore` は `Unverified`（S.id）で、S は本人確認していないまま、掲載中のまま（F2 の失敗時の扱い） |
| TC-store-unverifyStore-03 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が本人確認した掲載中の店 S（`version: 2`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`） | `unverifyStore(X, S.id, version: 2)` | `Forbidden`。S は Y で本人確認したまま（`Store.isOwnedBy`） |
| TC-store-unverifyStore-04 | 店の人 X が本人確認した掲載中の店 S（`version: 3`） | `unverifyStore(X, S.id, version: 2)` | `VersionConflict`。S は X で本人確認したまま |
| TC-store-unverifyStore-05 | ID Z の店がない | `unverifyStore(X, Z, version: 1)` | `NotFound` |

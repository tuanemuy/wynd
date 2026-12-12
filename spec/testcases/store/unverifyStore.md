# unverifyStore

[usecases/store.md#unverifyStore](../../usecases/store.md#unverifystore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-unverifyStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の、`photoKey` K の本人確認を持つ閉店の店 S（`version: 4`） | `unverifyStore(X, S.id, version: 4)` | `Released`。`StoreRepository.findById(S.id)` は本人確認を持たない閉店の店で、`version` は 5。`StoreRepository.findByOwner(X の OwnerIdentity)` は `null`。`StoreRepository.isImageReferenced(K)` は `false` |
| TC-store-unverifyStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `minato_coffee`）の本人確認を持つ、リンク `instagram:minato_coffee` の掲載中の店 S（`version: 1`） | `unverifyStore(X, S.id, version: 1)` の後、`findOwnerStore(X)` | `unverifyStore` は `Released`。`findOwnerStore` は `Claimable`（S.id）で、S は本人確認を持たないまま、掲載中のまま（F2 の失敗時の扱い） |
| TC-store-unverifyStore-03 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）の本人確認を持つ掲載中の店 S1（`version: 2`）と、本人確認のない掲載中の店 S2（`version: 1`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`） | `unverifyStore(X, S1.id, version: 2)`、`unverifyStore(X, S2.id, version: 1)` | どちらも `Forbidden`。S1 の本人確認は Y のまま、S2 は本人確認を持たないまま（`Store.isHeldBy`） |
| TC-store-unverifyStore-06 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の本人確認を持つ掲載をやめた店 S（`version: 2`） | `unverifyStore(X, S.id, version: 2)` | `Released`。`StoreRepository.findById(S.id)` は本人確認を持たない掲載をやめた店で、`version` は 3（シナリオ「掲載をやめている店の本人確認を解除しても、店は掲載をやめたまま残る」） |

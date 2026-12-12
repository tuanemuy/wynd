# revokeStoreOwnership

[usecases/store.md#revokeStoreOwnership](../../usecases/store.md#revokestoreownership)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-revokeStoreOwnership-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の、`photoKey` K の本人確認を持つ掲載中の店 S（`version: 3`） | `revokeStoreOwnership(admin, S.id, version: 3)` | `Revoked`。`StoreRepository.findById(S.id)` は本人確認を持たない掲載中の店で、`version` は 4。`StoreRepository.findByOwner(X の OwnerIdentity)` は `null`。`StoreRepository.isImageReferenced(K)` は `false` |
| TC-store-revokeStoreOwnership-02 | 本人確認のない掲載中の店 S（`version: 2`） | `revokeStoreOwnership(admin, S.id, version: 2)` | `NotRevocable`。S は変わらない（`version` は 2） |

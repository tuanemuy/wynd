# markStoreReviewed

[usecases/store.md#markStoreReviewed](../../usecases/store.md#markstorereviewed)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-markStoreReviewed-01 | レビュー待ちの掲載中の店 S（`version: 1`） | `markStoreReviewed(admin, S.id, version: 1)` | `Reviewed`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みで、`version` は 2。`StoreRepository.listReviewQueue` に出ない |
| TC-store-markStoreReviewed-02 | レビュー済みの掲載中の店 S（`version: 4`） | `markStoreReviewed(admin, S.id, version: 4)` | `NotAwaitingReview`。S は変わらない（`version` は 4） |
| TC-store-markStoreReviewed-03 | レビュー待ちの掲載中の店 S（`version: 2`） | `markStoreReviewed(admin, S.id, version: 1)` | `VersionConflict`。S はレビュー待ちのまま |
| TC-store-markStoreReviewed-04 | ID Z の店がない | `markStoreReviewed(admin, Z, version: 1)` | `NotFound` |

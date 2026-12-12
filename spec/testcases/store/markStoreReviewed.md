# markStoreReviewed

[usecases/store.md#markStoreReviewed](../../usecases/store.md#markstorereviewed)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-markStoreReviewed-01 | レビュー待ちの掲載中の店 S（`version: 1`） | `markStoreReviewed(admin, S.id, version: 1, facts: null)` | `Reviewed`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みで、`version` は 2。`StoreRepository.listReviewQueue` に出ない |
| TC-store-markStoreReviewed-02 | レビュー済みの掲載中の店 S（`version: 4`） | `markStoreReviewed(admin, S.id, version: 4, facts: null)` | `NotAwaitingReview`。S は変わらない（`version` は 4） |
| TC-store-markStoreReviewed-05 | レビュー待ちの掲載中の店 S（店名「Minato」、住所「東京都台東区谷中1-2-3」、`category: "other"`、`version: 1`）。`PlaceDirectory.geocode("東京都台東区根津2-3-4")` は (35.718, 139.763) を返す | `markStoreReviewed(admin, S.id, version: 1, facts: { name: "港珈琲", address: "東京都台東区根津2-3-4", category: "cafe" })` | `Reviewed`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みで、店名「港珈琲」、住所「東京都台東区根津2-3-4」、位置 (35.718, 139.763)、`category: "cafe"`（シナリオ「直すところがあれば、店名・住所・カテゴリーを入れてからレビュー済みにする」） |

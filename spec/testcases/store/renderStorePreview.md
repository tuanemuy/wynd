# renderStorePreview

[usecases/store.md#renderStorePreview](../../usecases/store.md#renderstorepreview)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-renderStorePreview-01 | 本人確認していない掲載中の店 S（`version: 3`） | `renderStorePreview(S.id, 3)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), null)` が返すもの。`Store.preview(S)` の `photoKey` は `null` |
| TC-store-renderStorePreview-02 | 本人確認した掲載中の店 S（`version: 5`、`photoKey` K）。`ImageStorage.read(K)` は写真のバイト列 P | `renderStorePreview(S.id, 5)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), P)` が返すもの。`Store.preview(S)` の `photoKey` は K |
| TC-store-renderStorePreview-03 | 確認待ちの店 A（`version: 1`）と、掲載をやめた店 B（`version: 6`） | `renderStorePreview(A.id, 1)`、`renderStorePreview(B.id, 6)` | どちらも `NotFound`（`Store.isPublic`） |
| TC-store-renderStorePreview-04 | ID Z の店がない | `renderStorePreview(Z, 1)` | `NotFound` |
| TC-store-renderStorePreview-05 | 本人確認していない掲載中の店 S（`version: 4`） | `renderStorePreview(S.id, 3)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), null)` が返すもの。`Store.preview(S)` の `version` は 4 |
| TC-store-renderStorePreview-06 | 店 M（`version: 2`）を、本人確認していない掲載中の店 T（`version: 5`）にまとめた | `renderStorePreview(M.id, 2)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(T), null)` が返すもの（`StoreLocator.current`） |

# renderStorePreview

[usecases/store.md#renderStorePreview](../../usecases/store.md#renderstorepreview)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-renderStorePreview-01 | 本人確認のない掲載中の店 S。`Store.preview(S).revision` は R | `renderStorePreview(S.id, R)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), null)` が返すもの。`Store.preview(S)` の `photoKey` は `null` |
| TC-store-renderStorePreview-02 | 本人確認（`photoKey` K）を持つ掲載中の店 S。`Store.preview(S).revision` は R。`ImageStorage.read(K)` は写真のバイト列 P | `renderStorePreview(S.id, R)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), P)` が返すもの。`Store.preview(S)` の `photoKey` は K |
| TC-store-renderStorePreview-03 | 本人確認のない確認待ちの店 A と、掲載をやめた店 B | `renderStorePreview(A.id, "r")`、`renderStorePreview(B.id, "r")` | どちらも `NotFound`（`Store.isPublic`） |
| TC-store-renderStorePreview-05 | 本人確認のない掲載中の店 S。店名を変える前の `Store.preview(S).revision` は R0、変えた後は R1 | 店名を変えた後に `renderStorePreview(S.id, R0)` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(S), null)` が返すもの（今の店名で描く） |
| TC-store-renderStorePreview-06 | 店 M を、本人確認のない掲載中の店 T にまとめた | `renderStorePreview(M.id, "r")` | `Image`。バイト列は `PreviewRenderer.render(Store.preview(T), null)` が返すもの（`StoreLocator.current`） |

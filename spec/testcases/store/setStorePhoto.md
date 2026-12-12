# setStorePhoto

[usecases/store.md#setStorePhoto](../../usecases/store.md#setstorephoto)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-setStorePhoto-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の、写真のない本人確認を持つ掲載中の店 S（`version: 2`）。JPEG の画像のバイト列 B（1MB） | `setStorePhoto(X, S.id, version: 2, photo: { bytes: B, contentType: "image/jpeg" })` | `Updated`。`StoreRepository.findById(S.id)` の本人確認の `photoKey` は新しい K、`version` は 3。`ImageStorage.read(K)` は B |
| TC-store-setStorePhoto-02 | 店の人 X の、`photoKey` K1 の本人確認を持つ掲載中の店 S（`version: 3`）。JPEG の画像のバイト列 B2 | `setStorePhoto(X, S.id, version: 3, photo: { bytes: B2, contentType: "image/jpeg" })` | `Updated`。S の本人確認の `photoKey` は K1 と違う K2 で、`ImageStorage.read(K2)` は B2。`StoreRepository.isImageReferenced(K1)` は `false` |
| TC-store-setStorePhoto-03 | 店の人 X の、`photoKey` K1 の本人確認を持つ掲載中の店 S（`version: 3`） | `setStorePhoto(X, S.id, version: 3, photo: null)` | `Updated`。S の本人確認の `photoKey` は `null`。`StoreRepository.isImageReferenced(K1)` は `false`。`Store.preview(S)` の `photoKey` は `null` |
| TC-store-setStorePhoto-04 | 店の人 X の、`photoKey` K1 の本人確認を持つ掲載中の店 S（`version: 3`）。テキストのバイト列 B | `setStorePhoto(X, S.id, version: 3, photo: { bytes: B, contentType: "text/plain" })` | `InvalidImage`。S の本人確認の `photoKey` は K1 のまま、`version` は 3（シナリオ「使えないことを示し、今の写真を保つ」） |
| TC-store-setStorePhoto-05 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）の、`photoKey` K1 の本人確認を持つ掲載中の店 S1（`version: 3`）と、本人確認のない掲載中の店 S2（`version: 1`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`）。JPEG の画像のバイト列 B | `setStorePhoto(X, S1.id, version: 3, photo: { bytes: B, contentType: "image/jpeg" })`、`setStorePhoto(X, S2.id, version: 1, photo: { bytes: B, contentType: "image/jpeg" })` | どちらも `Forbidden`。S1 の本人確認の `photoKey` は K1 のまま、S2 は本人確認を持たないまま（`Store.isHeldBy`） |
| TC-store-setStorePhoto-06 | 店の人 X の、`photoKey` K1 の本人確認を持つ掲載中の店 S（`version: 4`）。JPEG の画像のバイト列 B2 | `setStorePhoto(X, S.id, version: 3, photo: { bytes: B2, contentType: "image/jpeg" })` | `VersionConflict`。S の本人確認の `photoKey` は K1 のまま。置いた B2 の画像は `ImageStorage` に残り、どの店も参照しない（F3 の失敗時の扱い。`cleanUpImages` が消す） |

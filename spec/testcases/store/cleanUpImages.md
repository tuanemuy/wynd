# cleanUpImages

[usecases/store.md#cleanUpImages](../../usecases/store.md#cleanupimages)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-cleanUpImages-01 | 今は T。T の 25 時間前に置いた画像 K1 を、どの店も参照しない | `cleanUpImages()` | 1 を返す。`ImageStorage.read(K1)` は `null` |
| TC-store-cleanUpImages-02 | 今は T。T の 25 時間前に置いた画像 K2 が店 A の `profile.iconKey`、K3 が本人確認した店 B の `photoKey` | `cleanUpImages()` | 0 を返す。`ImageStorage.read(K2)`、`ImageStorage.read(K3)` は画像を返す |
| TC-store-cleanUpImages-03 | 今は T。T の 1 時間前に置いた画像 K4 を、どの店も参照しない | `cleanUpImages()` | 0 を返す。`ImageStorage.read(K4)` は画像を返す |
| TC-store-cleanUpImages-04 | 今は T。T の 25 時間前に置いた画像 K5 と K6 を、どの店も参照しない。前の回は K5 を消した後、K6 を消す前に止まった | `cleanUpImages()` | 1 を返す。`ImageStorage.read(K5)`、`ImageStorage.read(K6)` はどちらも `null`（F3 の失敗時の扱い） |

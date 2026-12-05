# getPublicStore

[usecases/store.md#getPublicStore](../../usecases/store.md#getpublicstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-getPublicStore-01 | 本人確認していない掲載中の店 S（店名「港珈琲」、住所「東京都台東区谷中1-2-3」、`category: "cafe"`、`profile.iconKey` K、`bio`「谷中の珈琲店」、リンク `instagram:minato_coffee` と `website:minato.example`、`version: 4`） | `getPublicStore(S.id)` | `Public`。店名・カテゴリー・アイコンのURL（`ImageStorage.publicUrl(K)`）・紹介文・2 つのリンクを持ち、本人確認していないことを示す。「Googleマップで開く」のURLは `Store.googleMapsUrl(S)`。`version` は 4 |
| TC-store-getPublicStore-02 | 閉店の店 S | `getPublicStore(S.id)` | `Public`。閉店していることを示す（`Store.isPublic`） |
| TC-store-getPublicStore-03 | 本人確認した掲載中の店 S | `getPublicStore(S.id)` | `Public`。本人確認していることを示す |
| TC-store-getPublicStore-04 | 確認待ちの店 A と、掲載をやめた店 B | `getPublicStore(A.id)`、`getPublicStore(B.id)` | どちらも `NotPublic`。店の情報を含まない（`Store.isPublic`） |
| TC-store-getPublicStore-05 | 店 M を掲載中の店 T にまとめた（M は `mergedInto: T.id` のまとめた店） | `getPublicStore(M.id)` | `Redirect`。今の店の ID は T.id（`StoreLocator.current`） |
| TC-store-getPublicStore-06 | ID Z の店がない | `getPublicStore(Z)` | `NotFound` |
| TC-store-getPublicStore-07 | 店 M を確認待ちの店 T にまとめた | `getPublicStore(M.id)` | `Redirect`。今の店の ID は T.id。続けて `getPublicStore(T.id)` は `NotPublic` |

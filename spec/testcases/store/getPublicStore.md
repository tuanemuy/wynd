# getPublicStore

[usecases/store.md#getPublicStore](../../usecases/store.md#getpublicstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-getPublicStore-01 | 本人確認していない掲載中の店 S（店名「港珈琲」、住所「東京都台東区谷中1-2-3」、`category: "cafe"`、`profile.iconKey` K、`bio`「谷中の珈琲店」、リンク `instagram:minato_coffee` と `website:minato.example`） | `getPublicStore(S.id)` | `Public`。店名・カテゴリー・アイコンのURL（`ImageStorage.publicUrl(K)`）・紹介文・2 つのリンクを持ち、本人確認していないことを示す。「Googleマップで開く」のURLは `Store.googleMapsUrl(S)`。プレビューの版は `Store.preview(S).revision` |
| TC-store-getPublicStore-02 | 閉店の店 S | `getPublicStore(S.id)` | `Public`。閉店していることを示す（`Store.isPublic`） |
| TC-store-getPublicStore-03 | 本人確認を持つ掲載中の店 S | `getPublicStore(S.id)` | `Public`。本人確認していることを示す。プレビューの版は `Store.preview(S).revision` |
| TC-store-getPublicStore-04 | 確認待ちの店 A と、掲載をやめた店 B | `getPublicStore(A.id)`、`getPublicStore(B.id)` | どちらも `NotPublic`。店の情報を含まない（`Store.isPublic`） |
| TC-store-getPublicStore-05 | 店 M を掲載中の店 T にまとめた（M は `mergedInto: T.id` のまとめた店） | `getPublicStore(M.id)` | `Redirect`。今の店の ID は T.id（`StoreLocator.current`） |
| TC-store-getPublicStore-08 | 本人確認のない掲載中の店 S。`getPublicStore(S.id)` のプレビューの版は R1 | 管理者が `closeStore` で S を閉店にした後に `getPublicStore(S.id)`、続けて `editStoreFacts` で S の店名を変えた後に `getPublicStore(S.id)` | 閉店にした後の版は R1。店名を変えた後の版は R1 と違う（シナリオ「店名・カテゴリー・場所・写真が変わると、新しく送るリンクには新しいプレビュー画像が出る」） |
| TC-store-getPublicStore-09 | ID Z の店がない | `getPublicStore(Z)` | `NotFound`（シナリオ「URLに当たる店がない」） |

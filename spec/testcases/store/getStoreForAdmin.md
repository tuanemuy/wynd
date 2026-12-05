# getStoreForAdmin

[usecases/store.md#getStoreForAdmin](../../usecases/store.md#getstoreforadmin)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-getStoreForAdmin-01 | 確認待ちの店 S（店名「港珈琲」、住所「東京都台東区谷中1-2-3」、リンク `instagram:minato_coffee`、`version: 2`） | `getStoreForAdmin(admin, S.id)` | `Found`。状態「確認待ち」・店名・住所・位置・カテゴリー・リンクを持ち、`version` は 2 |
| TC-store-getStoreForAdmin-02 | 本人確認した掲載をやめた店 S（`profile.iconKey` K1、`photoKey` K2） | `getStoreForAdmin(admin, S.id)` | `Found`。状態「掲載をやめた」と本人確認していることを持つ。アイコンのURLは `ImageStorage.publicUrl(K1)`、写真のURLは `ImageStorage.publicUrl(K2)` |
| TC-store-getStoreForAdmin-03 | 店 M を確認待ちの店 T にまとめた | `getStoreForAdmin(admin, M.id)` | `Redirect`。今の店の ID は T.id（`StoreLocator.current`） |
| TC-store-getStoreForAdmin-04 | ID Z の店がない | `getStoreForAdmin(admin, Z)` | `NotFound` |

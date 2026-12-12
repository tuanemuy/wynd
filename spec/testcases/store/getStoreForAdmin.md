# getStoreForAdmin

[usecases/store.md#getStoreForAdmin](../../usecases/store.md#getstoreforadmin)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-getStoreForAdmin-01 | 確認待ちの店 S（店名「港珈琲」、住所「東京都台東区谷中1-2-3」、リンク `instagram:minato_coffee`、`version: 2`） | `getStoreForAdmin(admin, S.id)` | `Found`。状態「確認待ち」・店名・住所・位置・カテゴリー・リンクと、本人確認がないことを持ち、`version` は 2 |
| TC-store-getStoreForAdmin-02 | 本人確認を持つ掲載をやめた店 S（`profile.iconKey` K1） | `getStoreForAdmin(admin, S.id)` | `Found`。状態「掲載をやめた」と、本人確認があることを持つ。アイコンのURLは `ImageStorage.publicUrl(K1)` |
| TC-store-getStoreForAdmin-03 | 店 M を確認待ちの店 T にまとめた | `getStoreForAdmin(admin, M.id)` | `Redirect`。今の店の ID は T.id（`StoreLocator.current`） |

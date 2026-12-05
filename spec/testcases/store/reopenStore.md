# reopenStore

[usecases/store.md#reopenStore](../../usecases/store.md#reopenstore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-reopenStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した閉店の店 S（`version: 4`） | X が `reopenStore(owner X, S.id, version: 4)` | `Reopened`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みの店で、`version` は 5 |
| TC-store-reopenStore-02 | 本人確認していない閉店の店 S（`version: 3`） | 管理者が `reopenStore(admin, S.id, version: 3)` | `Reopened`。S は掲載中・レビュー済み |
| TC-store-reopenStore-03 | 掲載中の店 S（`version: 2`） | 管理者が `reopenStore(admin, S.id, version: 2)` | `NotReopenable`。S は変わらない |
| TC-store-reopenStore-04 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した閉店の店 S（`version: 4`） | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が `reopenStore(owner Y, S.id, version: 4)` | `Forbidden`。S は閉店のまま（`Store.canManage`） |
| TC-store-reopenStore-05 | 閉店の店 S（`version: 3`） | 管理者が `reopenStore(admin, S.id, version: 2)` | `VersionConflict`。S は閉店のまま |
| TC-store-reopenStore-06 | ID Z の店がない | 管理者が `reopenStore(admin, Z, version: 1)` | `NotFound` |

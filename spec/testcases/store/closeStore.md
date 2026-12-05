# closeStore

[usecases/store.md#closeStore](../../usecases/store.md#closestore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-closeStore-01 | 本人確認していない掲載中の店 S（`version: 2`）。今は T | 管理者が `closeStore(admin, S.id, version: 2)` | `Closed`。`StoreRepository.findById(S.id)` は閉店の店で、`closedAt` は T、`version` は 3 |
| TC-store-closeStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 5`） | X が `closeStore(owner X, S.id, version: 5)` | `Closed`。S は閉店の店で、本人確認したまま |
| TC-store-closeStore-03 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載をやめた店 S（`version: 6`） | 管理者が `closeStore(admin, S.id, version: 6)` | `NotClosable`。S は掲載をやめたのまま |
| TC-store-closeStore-04 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 5`） | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が `closeStore(owner Y, S.id, version: 5)` | `Forbidden`。S は掲載中のまま（`Store.canManage`） |
| TC-store-closeStore-05 | 掲載中の店 S（`version: 3`） | 管理者が `closeStore(admin, S.id, version: 2)` | `VersionConflict`。S は掲載中のまま |
| TC-store-closeStore-06 | ID Z の店がない | 管理者が `closeStore(admin, Z, version: 1)` | `NotFound` |

# restoreStore

[usecases/store.md#restoreStore](../../usecases/store.md#restorestore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-restoreStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載をやめた店 S（閉店から掲載をやめた、`version: 5`） | `restoreStore(X, S.id, version: 5)` | `Restored`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みの店で、`version` は 6 |
| TC-store-restoreStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 3`） | `restoreStore(X, S.id, version: 3)` | `NotWithdrawn`。S は変わらない |
| TC-store-restoreStore-03 | 本人確認を解除した掲載をやめた店 S（`version: 6`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`）は、解除する前に S を本人確認していた | `restoreStore(X, S.id, version: 6)` | `Forbidden`。S は掲載をやめたのまま（`Store.isOwnedBy`。シナリオ「掲載をやめている店は、もう一度本人確認するまで掲載を戻せない」） |
| TC-store-restoreStore-04 | 店の人 X が本人確認した掲載をやめた店 S（`version: 5`） | `restoreStore(X, S.id, version: 4)` | `VersionConflict`。S は掲載をやめたのまま |
| TC-store-restoreStore-05 | ID Z の店がない | `restoreStore(X, Z, version: 1)` | `NotFound` |

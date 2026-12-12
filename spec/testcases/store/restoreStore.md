# restoreStore

[usecases/store.md#restoreStore](../../usecases/store.md#restorestore)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-restoreStore-01 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の本人確認を持つ、掲載中から掲載をやめた店 S（`wasClosed: false`、`version: 5`） | `restoreStore(X, S.id, version: 5)` | `Restored`。`StoreRepository.findById(S.id)` は掲載中・レビュー済みの店で、`version` は 6 |
| TC-store-restoreStore-02 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）の本人確認を持つ掲載中の店 S（`version: 3`） | `restoreStore(X, S.id, version: 3)` | `NotWithdrawn`。S は変わらない |
| TC-store-restoreStore-03 | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）の本人確認を持つ掲載をやめた店 S1（`version: 6`）と、本人確認を解除した掲載をやめた店 S2（`version: 4`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`）は、解除する前に S2 を本人確認していた | `restoreStore(X, S1.id, version: 6)`、`restoreStore(X, S2.id, version: 4)` | どちらも `Forbidden`。S1・S2 は掲載をやめたのまま（`Store.isHeldBy`。シナリオ「掲載をやめた店の状態を変えるのは、本人確認した店の人だけ」） |
| TC-store-restoreStore-06 | 店の人 X の本人確認を持つ、閉店から掲載をやめた店 S（`wasClosed: true`、`version: 7`） | `restoreStore(X, S.id, version: 7)` | `Restored`。S は閉店の店（シナリオ「掲載をやめる前の状態（掲載中か閉店）に戻る」） |

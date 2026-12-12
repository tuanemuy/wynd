# removeStoreLink

[usecases/store.md#removeStoreLink](../../usecases/store.md#removestorelink)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-removeStoreLink-01 | リンク `instagram:minato_coffee` と `website:minato.example` を持ち、`favored: true` の掲載中の店 S（`version: 3`） | `removeStoreLink(admin, S.id, version: 3, key: "website:minato.example")` | `Removed`。`StoreRepository.findById(S.id)` の `links` は `instagram:minato_coffee` だけで、`favored` は `true` のまま、`version` は 4。`StoreRepository.findByLinkKey("website:minato.example")` は `null` |
| TC-store-removeStoreLink-02 | リンク `instagram:minato_coffee` と `website:minato.example` を持ち、`favored: true` の掲載中の店 S（`version: 3`） | `removeStoreLink(admin, S.id, version: 3, key: "instagram:minato_coffee")` | `Removed`。S の `links` は `website:minato.example` だけで、`favored` は `false`（`Store.removeLink`） |
| TC-store-removeStoreLink-03 | リンク `instagram:minato_coffee` と `website:minato.example` を持つ掲載中の店 S1（`version: 2`）。リンク `website:nezu.example` だけを持つ確認待ちの店 S2（`version: 1`）。店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `yanaka_bar`）の本人確認（`linkKey` は `instagram:yanaka_bar`）を持ち、リンク `instagram:yanaka_bar`・`instagram:yanaka_old`・`website:yanaka.example` を持つ掲載中の店 S3（`version: 4`） | `removeStoreLink(admin, S1.id, version: 2, key: "x:minato")`、`removeStoreLink(admin, S2.id, version: 1, key: "website:nezu.example")`、`removeStoreLink(admin, S3.id, version: 4, key: "instagram:yanaka_bar")` | どれも `NotRemovable`。S1・S2・S3 のリンクと `version` は変わらない（`Store.removeLink`。持たないリンク、ただ 1 つのリンク、本人確認した店の人のリンク） |
| TC-store-removeStoreLink-05 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`、`handle` は `yanaka_bar`）の本人確認（`linkKey` は `instagram:yanaka_bar`）を持ち、リンク `instagram:yanaka_bar`・`instagram:yanaka_old` を持つ、`favored: true` の掲載中の店 S（`version: 4`） | `removeStoreLink(admin, S.id, version: 4, key: "instagram:yanaka_old")` | `Removed`。S の `links` は `instagram:yanaka_bar` だけで、`favored` は `false`。本人確認は X のまま |

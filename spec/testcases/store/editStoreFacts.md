# editStoreFacts

[usecases/store.md#editStoreFacts](../../usecases/store.md#editstorefacts)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-editStoreFacts-01 | 掲載中の店 S（店名「港珈琲」、住所「東京都台東区谷中1-2-3」、`category: "other"`、`version: 2`）。`PlaceDirectory.geocode("東京都台東区根津2-3-4")` は (35.718, 139.763) を返す | 管理者が `editStoreFacts(admin, S.id, version: 2, name: "港珈琲 根津店", address: "東京都台東区根津2-3-4", category: "cafe")` | `Updated`。`StoreRepository.findById(S.id)` は掲載中のまま、店名「港珈琲 根津店」、住所「東京都台東区根津2-3-4」、位置 (35.718, 139.763)、`category: "cafe"`、`version` は 3 |
| TC-store-editStoreFacts-02 | 掲載中の店 S（住所「東京都台東区谷中1-2-3」、位置 (35.720, 139.766)、`version: 2`）。`PlaceDirectory.geocode` は呼ばれれば (35.000, 139.000) を返す | 管理者が `editStoreFacts(admin, S.id, version: 2, name: "港珈琲", address: "東京都台東区谷中1-2-3", category: "cafe")` | `Updated`。S の位置は (35.720, 139.766) のまま |
| TC-store-editStoreFacts-03 | 店名のない、`favored: false` の住所待ちの店 S（`version: 1`）。S を保存した人は 1 人。`geocode` は位置を返す | 管理者が `editStoreFacts(admin, S.id, version: 1, name: "港珈琲", address: "東京都台東区谷中1-2-3", category: "cafe")` | `Updated`。S は確認待ちの店で、店名「港珈琲」と、その住所と位置の場所を持つ（`Store.editFacts`） |
| TC-store-editStoreFacts-04 | 場所 P を持つ登録しないの店 S（`version: 3`）。`geocode` は位置を返す | 管理者が `editStoreFacts(admin, S.id, version: 3, name: "港珈琲", address: "東京都台東区根津2-3-4", category: "cafe")` | `Updated`。S は登録しないのまま、場所は新しい住所と位置に置き換わる |
| TC-store-editStoreFacts-05 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 4`）。`geocode` は位置を返す | X が `editStoreFacts(owner X, S.id, version: 4, name: "港珈琲", address: "東京都台東区根津2-3-4", category: "cafe")` | `Updated`。S は新しい店名・場所・カテゴリーを持つ |
| TC-store-editStoreFacts-06 | 店の人 X（`OwnerIdentity` は `instagram` の `1001`）が本人確認した掲載中の店 S（`version: 4`） | 店の人 Y（`OwnerIdentity` は `instagram` の `2002`）が `editStoreFacts(owner Y, S.id, version: 4, name: "別の店", address: "東京都台東区根津2-3-4", category: "bar")` | `Forbidden`。S は変わらない（`Store.canManage`） |
| TC-store-editStoreFacts-07 | 掲載中の店 S（`version: 2`） | 管理者が `editStoreFacts(admin, S.id, version: 2, name: "   ", address: "東京都台東区谷中1-2-3", category: "cafe")` | `InvalidName`。S は変わらない |
| TC-store-editStoreFacts-09 | 掲載中の店 S（住所「東京都台東区谷中1-2-3」、`version: 2`）。`PlaceDirectory.geocode("どこにもない町1-1")` は `null` を返す | 管理者が `editStoreFacts(admin, S.id, version: 2, name: "港珈琲", address: "どこにもない町1-1", category: "cafe")` | `AddressNotFound`。S は変わらない（`version` は 2） |
| TC-store-editStoreFacts-12 | 掲載中の店 S（住所「東京都台東区谷中1-2-3」、`version: 2`）。`PlaceDirectory.geocode("東京都台東区根津2-3-4")` は `DirectoryUnavailable` を返す | 管理者が `editStoreFacts(admin, S.id, version: 2, name: "港珈琲", address: "東京都台東区根津2-3-4", category: "cafe")` | `DirectoryUnavailable`。S は変わらない（`version` は 2） |
| TC-store-editStoreFacts-13 | 掲載中の店 S（店名「港珈琲」、`version: 2`）を、管理者 A と、S の本人確認を持つ店の人 X がそれぞれ `version` 2 で開き、X が先に `editStoreFacts` で店名を「港珈琲 谷中」にした（S の `version` は 3）。`geocode` は位置を返す | 管理者 A が `editStoreFacts(admin A, S.id, version: 2, name: "港珈琲 根津店", address: "東京都台東区根津2-3-4", category: "cafe")` | `VersionConflict`。S の店名は「港珈琲 谷中」、`version` は 3 のまま（シナリオ「ほかの人が同時に店の情報を直していた」） |
| TC-store-editStoreFacts-14 | 店名のない、`favored: false` の住所待ちの店 S（`version: 1`）。S を保存した人は 2 人（`SaverCounter.count(S.id)` は 2）。`geocode` は位置を返す | 管理者が `editStoreFacts(admin, S.id, version: 1, name: "港珈琲", address: "東京都台東区谷中1-2-3", category: "cafe")` | `Updated`。S はレビュー待ちの掲載中の店で、店名「港珈琲」と、その住所と位置の場所を持つ（`RegistrationReview.apply`） |

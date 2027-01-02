# Store のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/store/](../testcases/store/) が定める。

## findStoresNearby

### 概要

周辺の範囲にある掲載中の店を、範囲の中心に近い順に返す。

### 入出力

- 入力: `bounds: GeoBounds`, `center: GeoPoint`, `categories: Category[] | null`
- 出力: 店の要約の列（300 件まで）と、ほかにも店があるか

### 使用するドメインの振る舞い・ポート

- `StoreRepository.listListedInBounds`（`limit: 300`）
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## searchDestinations

### 概要

地名・駅名・店名で、範囲を移す先の候補を探す。

### 入出力

- 入力: `query: string`、`near: GeoPoint | null`（利用者が見ている範囲の中心。なければ `null`）
- 出力: 地名・駅の候補（名前、種類、ある場所、位置、半径）の列か、場所の検索に届かなかったこと（`LocationsUnavailable`）と、掲載中の店の候補の列

### 使用するドメインの振る舞い・ポート

- `PlaceDirectory.searchLocations`（`limit: 5`）
- `StoreRepository.searchListedByName`（`limit: 5`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getPublicStore

### 概要

店のページに出す店の情報を返す。公開していない店の情報は返さない。

### 入出力

- 入力: `storeId: StoreId`
- 出力: 結果の種類 `Public`（店のページに出す店の情報、「Googleマップで開く」のURL、プレビューの版）、`Redirect`（今の店の ID）、`NotPublic`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Store.isPublic`, `Store.googleMapsUrl`, `Store.preview`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## renderStorePreview

### 概要

登録された店のプレビュー画像を描く。

### 入出力

- 入力: `storeId: StoreId`, `revision: string`
- 出力: 結果の種類 `Image`（PNG のバイト列、`revision` が今の版と同じか）、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Store.isPublic`, `Store.preview`
- `ImageStorage.read`
- `PreviewRenderer.render`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## listReviewQueue

### 概要

管理者が確かめる、確認待ち・住所待ち・レビュー待ちの店を返す。

### 入出力

- 入力: `admin: AdminActor`, `cursor: string | null`
- 出力: 店の要約の列と、続きのカーソル

### 使用するドメインの振る舞い・ポート

- `StoreRepository.listReviewQueue`（`limit: 50`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getStoreForAdmin

### 概要

管理者が確かめる 1 つの店の、状態を含むすべての情報を返す。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`
- 出力: 結果の種類 `Found`（店の全情報と写真、本人確認の有無、外せるリンク、店の `version`）、`Redirect`（今の店の ID）、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## searchStoresForAdmin

### 概要

管理者が、確かめたい店を店名かリンクで探す。状態を問わない。

### 入出力

- 入力: `admin: AdminActor`, `query: string`
- 出力: 店の要約（店の `version` を含む）の列

### 使用するドメインの振る舞い・ポート

- `StoreRepository.searchForAdmin`（`limit: 20`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## addStoreByUrl

### 概要

管理者がURLから店を加える。URLの店がなければ、自動で情報を埋めて店を作る。保存はしない。

### 入出力

- 入力: `admin: AdminActor`, `url: string`
- 出力: 結果の種類 `Created`（店の ID）、`Existing`（店の ID）、`InvalidUrl`

### 使用するドメインの振る舞い・ポート

- `StoreLink.parse`
- `StoreIntake.resolve`, `StoreIntake.accept`（`origin: "admin"`）

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<StoreTx>`）
- `StoreIntake.resolve` はスコープの前に呼ぶ
- スコープ: `StoreIntake.accept` による店の確定
- ロールバックが起きる条件: なし

## registerStore

### 概要

管理者が登録されていない店を登録する。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`, `facts: { name: string; address: string; category: Category } | null`
- 出力: 結果の種類 `Registered`、`MissingFacts`、`NotRegistrable`、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`DirectoryUnavailable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成（`facts` があるとき）
- `Store.locationFor`, `PlaceDirectory.geocode`（`facts` があり、`locationFor` が `null` のとき）
- `StoreRepository.findById`, `StoreRepository.save`
- `Store.register`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する。`geocode` は保存の前に呼ぶ

## rejectStore

### 概要

管理者が店を登録しないにする。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Rejected`、`NotRejectable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.reject`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## markStoreReviewed

### 概要

管理者が自動で登録した店をレビュー済みにする。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`, `facts: { name: string; address: string; category: Category } | null`
- 出力: 結果の種類 `Reviewed`、`NotAwaitingReview`、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`DirectoryUnavailable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成（`facts` があるとき）
- `Store.locationFor`, `PlaceDirectory.geocode`（`facts` があり、`locationFor` が `null` のとき）
- `StoreRepository.findById`, `StoreRepository.save`
- `Store.markReviewed`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する。`geocode` は保存の前に呼ぶ

## removeStoreLink

### 概要

管理者が、店の違うリンクを外す。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`, `key: LinkKey`
- 出力: 結果の種類 `Removed`、`NotRemovable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.removeLink`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## revokeStoreOwnership

### 概要

管理者が、違うとわかった店の本人確認を外す。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Revoked`、`NotRevocable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.revokeOwnership`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## mergeStores

### 概要

管理者が、重複の店を正しい店にまとめる。重複の店のリンクと、店に付く保存を正しい店に移す。

### 入出力

- 入力: `admin: AdminActor`, `sourceId: StoreId`, `sourceVersion: number`, `targetId: StoreId`, `targetVersion: number`
- 出力: 結果の種類 `Merged`、`NotMergeable`、`VersionConflict`、`NotFound`、`TargetNotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`, `StoreRepository.listMergedInto`
- `Store.mergeInto`, `Store.redirect`
- `StoreAttachments.moveTo`
- `RegistrationReview.apply`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<StoreMergeTx>`）
- スコープ: 2 つの店の読み取り、まとめた店の保存（`stores.save` を重複の店、正しい店の順に呼ぶ。重複の店を先に保存してリンクを外してから、正しい店にリンクを足す）、重複の店にまとめていた店の付け替え（`listMergedInto` の店ごとに `redirect` して `stores.save`）、`attachments.moveTo`、正しい店の `RegistrationReview.apply`
- ロールバックが起きる条件: どれかの `stores.save` が `VersionConflict` を返した、保存の移し替えが失敗した

## editStoreFacts

### 概要

管理者か店の人が、店名・住所・カテゴリーを直す。住所から地図上の位置を決める。

### 入出力

- 入力: `manager: StoreManager`, `storeId: StoreId`, `version: number`, `name: string`, `address: string`, `category: Category`
- 出力: 結果の種類 `Updated`、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`DirectoryUnavailable`、`Forbidden`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成
- `Store.locationFor`, `PlaceDirectory.geocode`（`locationFor` が `null` のとき）
- `StoreRepository.findById`, `StoreRepository.save`
- `Store.editFacts`
- `RegistrationReview.apply`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<StoreTx>`）。`geocode` はスコープの前に呼ぶ
- スコープ: 店の読み取り、直した店の保存（`stores.save`、入力の `version` を渡す）と、その店の `RegistrationReview.apply`
- ロールバックが起きる条件: `stores.save` が `VersionConflict` を返した

## closeStore

### 概要

管理者か店の人が、掲載中の店を閉店にする。

### 入出力

- 入力: `manager: StoreManager`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Closed`、`Forbidden`、`NotClosable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.close`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## reopenStore

### 概要

管理者か店の人が、閉店の店を掲載中に戻す。

### 入出力

- 入力: `manager: StoreManager`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Reopened`、`Forbidden`、`NotReopenable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.reopen`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## findOwnerStore

### 概要

店の管理を開くときに、SNSでログインした店の人の店と、その本人確認の様子を返す。店は書き換えない。

### 入出力

- 入力: `owner: OwnerActor`
- 出力: 結果の種類 `Owned`（店の全情報と写真、店の `version`）、`Claimable`（本人確認できる店の ID）、`Unregistered`（登録されていない店の ID か `null` と、登録の初めの値）、`NotClaimable`（店の ID）

### 使用するドメインの振る舞い・ポート

- `OwnerStoreFinder.find`
- `StoreIntake.prefillForOwner`（`Unregistered` を返すとき）
- `Store.registrationFacts`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（店への書き込みなし。`prefillForOwner` はアイコンを `ImageStorage` に置く）

## verifyOwnerStore

### 概要

SNSでログインした店の人が、掲載を始めた自分の店を本人確認する。

### 入出力

- 入力: `owner: OwnerActor`
- 出力: 結果の種類 `Verified`（店の ID）、`Unregistered`、`NotClaimable`（店の ID）

### 使用するドメインの振る舞い・ポート

- `OwnerStoreFinder.find`
- `Store.verify`
- `StoreRepository.save`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<StoreTx>`）
- スコープ: `OwnerStoreFinder.find`（スコープのリポジトリで）による店の読み取りと、`claimable` の店に本人確認を持たせた店の保存（`stores.save`、読んだ `version` を渡す）
- ロールバックが起きる条件: なし（ほかのスコープとの競合は `UnitOfWork` が順に並べ、スコープの中の `OwnerStoreFinder.find` がその結果を読む）

## claimStore

### 概要

店の人が、自分の店を本人確認と同時に登録する。登録されていない店があればそれを登録し、なければ新しく作る。

### 入出力

- 入力: `owner: OwnerActor`, `name: string`, `address: string`, `category: Category`
- 出力: 結果の種類 `Registered`（店の ID）、`AlreadyOwned`（店の ID）、`AlreadyPublished`（掲載を始めた店の ID）、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`DirectoryUnavailable`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成
- `PlaceDirectory.geocode`
- `OwnerStoreFinder.find`
- `StoreIntake.prefillForOwner`（`links`・`profile`・`placeRef` の元）
- `Store.claim`
- `StoreRepository.save`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<StoreTx>`）。`geocode` と `prefillForOwner` はスコープの前に呼ぶ
- スコープ: `OwnerStoreFinder.find`（スコープのリポジトリで）による店の読み取り、本人確認を持つ店の保存（`stores.save`。登録されていない店があれば読んだ `version`、なければ `null` を渡す）
- ロールバックが起きる条件: なし（ほかのスコープとの競合は `UnitOfWork` が順に並べ、スコープの中の `OwnerStoreFinder.find` がその結果を読む）

## withdrawStore

### 概要

店の人が掲載をやめる。

### 入出力

- 入力: `owner: OwnerActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Withdrawn`、`Forbidden`、`NotWithdrawable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.withdraw`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## restoreStore

### 概要

店の人が掲載を戻す。

### 入出力

- 入力: `owner: OwnerActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Restored`、`Forbidden`、`NotWithdrawn`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.restore`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## setStorePhoto

### 概要

店の人がプレビュー画像の写真を上げるか、差し替えるか、外す。

### 入出力

- 入力: `owner: OwnerActor`, `storeId: StoreId`, `version: number`, `photo: { bytes: Uint8Array; contentType: string } | null`
- 出力: 結果の種類 `Updated`、`InvalidImage`、`Forbidden`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `ImageStorage.put`（`photo` があるとき。店を保存する前に置く）
- `StoreRepository.findById`, `StoreRepository.save`
- `Store.setPhoto`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する。画像を置くことと店の保存は別々に確定する

## unverifyStore

### 概要

店の人が本人確認を解除する。

### 入出力

- 入力: `owner: OwnerActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Released`、`Forbidden`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.release`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロック（入力の `version` を渡す）で確定する

## cleanUpImages

### 概要

店が参照しなくなった画像（アイコンと本人確認の写真）を消すジョブ。1 時間ごとに動く。

### 入出力

- 入力: なし
- 出力: 消した画像の数

### 使用するドメインの振る舞い・ポート

- `ImageStorage.listKeys`（`createdBefore` は今の 24 時間前、`limit: 500`。`nextCursor` が `null` になるまでたどる）, `ImageStorage.delete`
- `StoreRepository.isImageReferenced`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。画像ごとに `isImageReferenced` で確かめてから `delete` する

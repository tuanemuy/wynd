# Store のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/store/](../testcases/store/) が定める。

## findStoresNearby

### 概要

周辺の範囲にある掲載中の店を、範囲の中心に近い順に返す。

### 入出力

- 入力: `bounds: GeoBounds`, `center: GeoPoint`, `categories: Category[] | null`
- 出力: 店の要約の列

### 使用するドメインの振る舞い・ポート

- `StoreRepository.listListedInBounds`（`limit: 300`）
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## searchDestinations

### 概要

地名・駅名・店名で、範囲を移す先の候補を探す。

### 入出力

- 入力: `query: string`（前後の空白を除いて 1〜50 文字）
- 出力: 地名・駅の候補の列と、掲載中の店の候補の列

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
- 出力: 結果の種類 `Public`（店のページに出す店の情報、「Googleマップで開く」のURL、プレビュー画像のための `version`）、`Redirect`（今の店の ID）、`NotPublic`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Store.isPublic`, `Store.googleMapsUrl`, `Store.preview`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## renderStorePreview

### 概要

公開する店のプレビュー画像を描く。プレビュー画像のURLは店の ID と `version` を含み、`version` が変わると新しいURLになる。

### 入出力

- 入力: `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Image`（PNG のバイト列）、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Store.isPublic`, `Store.preview`
- `ImageStorage.read`
- `PreviewRenderer.render`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## listReviewQueue

### 概要

管理者の確認の一覧に出す、確認待ち・住所待ち・レビュー待ちの店を返す。

### 入出力

- 入力: `admin: AdminActor`, `cursor: string | null`
- 出力: 店の列（ID・状態・店名・リンク・作った日時）と、続きのカーソル

### 使用するドメインの振る舞い・ポート

- `StoreRepository.listReviewQueue`（`limit: 50`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getStoreForAdmin

### 概要

管理者が確かめる 1 つの店の、状態を含むすべての情報を返す。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`
- 出力: 結果の種類 `Found`（店の全情報と `version`）、`Redirect`（今の店の ID）、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## searchStoresForAdmin

### 概要

管理者が、確かめたい店を店名かリンクで探す。状態を問わない。

### 入出力

- 入力: `admin: AdminActor`, `query: string`（前後の空白を除いて 1〜100 文字）
- 出力: 店の列（ID・状態・店名・リンク）

### 使用するドメインの振る舞い・ポート

- `StoreRepository.searchForAdmin`（`limit: 20`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## addStoreByUrl

### 概要

管理者がURLから店を加える。URLを持つ店がなければ、自動で情報を埋めて確認待ちか住所待ちの店を作る。保存はしない。

### 入出力

- 入力: `admin: AdminActor`, `url: string`
- 出力: 結果の種類 `Created`（店の ID）、`Existing`（店の ID）、`InvalidUrl`

### 使用するドメインの振る舞い・ポート

- `StoreLink.parse`
- `StoreIntake.resolve`
- `Store.createDraft`
- `StoreRepository.save`, `StoreRepository.findById`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。店 1 つを `StoreRepository.save` 1 回で確定する。`LinkConflict` が返ったら、その `storeId` の店を読む

## registerStore

### 概要

管理者が登録されていない店を登録する。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Registered`、`MissingFacts`、`NotRegistrable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.register`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

## markStoreReviewed

### 概要

管理者が自動で登録した店をレビュー済みにする。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Reviewed`、`NotAwaitingReview`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.markReviewed`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

## editStoreFacts

### 概要

管理者か店の人が、店名・住所・カテゴリーを直す。住所から地図上の位置を決める。

### 入出力

- 入力: `manager: StoreManager`, `storeId: StoreId`, `version: number`, `name: string`, `address: string`, `category: Category`
- 出力: 結果の種類 `Updated`、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`Forbidden`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成
- `PlaceDirectory.geocode`（住所が今の住所と同じときは呼ばず、今の位置を使う）
- `StoreRepository.findById`, `StoreRepository.save`
- `Store.editFacts`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する。`geocode` は保存の前に呼ぶ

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

## findOwnerStore

### 概要

店の管理と店の方へを開くときに、SNSでログインした店の人の店と、その本人確認の様子を返す。店は書き換えない。

### 入出力

- 入力: `owner: OwnerActor`
- 出力: 結果の種類 `Owned`（店の全情報と `version`）、`Unverified`（本人確認できる登録された店の ID）、`RegistrationRequired`（登録されていない店の ID か `null`、埋めた店名・住所・カテゴリー・アイコンのURL・紹介文）、`NotClaimable`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findVerifiedByOwner`, `StoreRepository.findByLinkKey`
- `StoreLink.forOwner`
- `Store.isClaimableBy`
- `StoreIntake.prefillForOwner`（`RegistrationRequired` を返すとき）
- `Store.registrationFacts`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（店への書き込みなし。`prefillForOwner` はアイコンを `ImageStorage` に置く）

## verifyOwnerStore

### 概要

SNSでログインした店の人が、登録された自分の店を本人確認する。ログインした直後と、店の方へで本人確認を選んだときに呼ぶ。

### 入出力

- 入力: `owner: OwnerActor`
- 出力: 結果の種類 `Verified`（店の ID）、`NotRegistered`、`NotClaimable`、`Conflict`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findVerifiedByOwner`, `StoreRepository.findByLinkKey`, `StoreRepository.save`
- `StoreLink.forOwner`
- `Store.verify`

### トランザクション境界

- UnitOfWork: 不要。本人確認は、読んだ店の `version` を渡した `StoreRepository.save` 1 回で確定する。`VersionConflict` か `VerificationConflict` が返ったら、店を読み直して 1 回だけやり直す

## claimStore

### 概要

店の人が、自分の店を本人確認と同時に登録する。登録されていない店があればそれを登録し、なければ新しく作る。

### 入出力

- 入力: `owner: OwnerActor`, `name: string`, `address: string`, `category: Category`
- 出力: 結果の種類 `Registered`（店の ID）、`AlreadyOwned`（店の ID）、`AlreadyRegistered`（店の ID）、`InvalidName`、`InvalidAddress`、`AddressNotFound`、`Conflict`

### 使用するドメインの振る舞い・ポート

- `StoreName`, `Address` の生成
- `PlaceDirectory.geocode`
- `StoreRepository.findVerifiedByOwner`, `StoreRepository.findByLinkKey`, `StoreRepository.save`
- `StoreLink.forOwner`
- `StoreIntake.prefillForOwner`（`links`・`profile`・`placeRef` の元）
- `Store.claim`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。店 1 つを `StoreRepository.save` 1 回で確定する（登録されていない店があれば読んだ `version`、なければ `null` を渡す）。`geocode` と `prefillForOwner` は保存の前に呼ぶ。`VersionConflict`・`LinkConflict`・`VerificationConflict`・`DuplicateId` が返ったら、店を探し直して 1 回だけやり直す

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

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

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する。画像を置くことと店の保存は別々に確定する

## unverifyStore

### 概要

店の人が本人確認を解除する。

### 入出力

- 入力: `owner: OwnerActor`, `storeId: StoreId`, `version: number`
- 出力: 結果の種類 `Unverified`、`Forbidden`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.unverify`

### トランザクション境界

- UnitOfWork: 不要。`StoreRepository.save` の楽観ロックで確定する

## cleanUpImages

### 概要

どの店も参照しなくなった画像を消すジョブ。1 時間ごとに動く。

### 入出力

- 入力: なし
- 出力: 消した画像の数

### 使用するドメインの振る舞い・ポート

- `ImageStorage.listKeys`（`createdBefore` は今の 24 時間前、`limit: 500`。`nextCursor` が `null` になるまでたどる）, `ImageStorage.delete`
- `StoreRepository.isImageReferenced`
- `Clock.now`

置いてから 24 時間たっていない画像は消さない。置いた直後で、まだ店に保存していない画像を消さないため。

### トランザクション境界

- UnitOfWork: 不要。画像ごとに `isImageReferenced` で確かめてから `delete` する

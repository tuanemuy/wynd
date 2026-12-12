# Bookmark のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/bookmark/](../testcases/bookmark/) が定める。

保存を書くユースケースは `userId` を受け取る。端末にまだ利用者がいなければ、呼び出し側が先に `startGuest`（[account.md](./account.md)）で匿名の利用者を作る。

## saveStore

### 概要

利用者が店を保存する。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Saved`（保存した今の店の ID）、`AlreadySaved`、`NotSavable`、`NotFound`、`UnknownUser`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Save.create`
- `SaveRecorder.add`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 今の店の読み取り（`StoreLocator.current` をスコープの `StoreRepository` で）と、`SaveRecorder.add`
- ロールバックが起きる条件: `SaveRecorder.add` が `UnknownUser`・`NotSavable`・`AlreadySaved` を返した

## saveStoreByUrl

### 概要

利用者が、店のSNSかサイトのURLで店を保存する。URLの店がなければ、自動で情報を埋めて店を作る。

### 入出力

- 入力: `userId: UserId`, `url: string`, `name: string | null`, `address: string | null`, `near: GeoPoint | null`（利用者が見ている範囲の中心）
- 出力: 結果の種類 `Saved`（店の ID、新しく作った店か、`Store.isPublic` の店か）、`AlreadySaved`（店の ID、`Store.isPublic` の店か）、`NotSavable`、`InvalidUrl`、`UnknownUser`

### 使用するドメインの振る舞い・ポート

- `StoreLink.parse`
- `StoreIntake.resolve`（`hints.place: null`、`hints.extraLinks: []`）, `StoreIntake.accept`（`origin: "userSave"`）
- `Save.create`
- `SaveRecorder.add`
- `Clock.now`
- `Store.isPublic`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- `StoreIntake.resolve` はスコープの前に呼ぶ
- スコープ: `StoreIntake.accept` による店の確定と、その店への `SaveRecorder.add`
- ロールバックが起きる条件: `SaveRecorder.add` が `UnknownUser`・`NotSavable`・`AlreadySaved` を返した

## unsaveStore

### 概要

利用者が保存を外す。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Unsaved`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `SaveRepository.delete`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 今の店の読み取り（`StoreLocator.current` をスコープの `StoreRepository` で）と、`saves.delete`
- ロールバックが起きる条件: なし

## recordVisit

### 概要

利用者が店で「行った」を選び、訪問を 1 件記録する。保存していない店なら、保存して記録する。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Visited`（訪問の ID、新しく保存したか）、`NotSavable`、`NotFound`、`UnknownUser`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`（保存は今の店の ID で探す）
- `SaveRepository.find`, `SaveRepository.update`
- `Save.create`, `Save.recordVisit`
- `SaveRecorder.add`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 今の店と保存の読み取り、保存があれば訪問を足した保存の `saves.update`、なければ訪問を持つ新しい保存の `SaveRecorder.add`
- ロールバックが起きる条件: `SaveRecorder.add` が `UnknownUser`・`NotSavable` を返した

## deleteVisit

### 概要

利用者が訪問履歴から訪問を 1 件消す。保存は残る。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`, `visitId: VisitId`
- 出力: 結果の種類 `Deleted`、`VisitNotFound`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `SaveRepository.find`, `SaveRepository.update`
- `Save.removeVisit`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 今の店の読み取り（`StoreLocator.current` をスコープの `StoreRepository` で）、保存の読み取り（`saves.find`）と、変えた保存の `saves.update`
- ロールバックが起きる条件: なし

## setMemo

### 概要

利用者が保存にメモを付けるか、消す。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`, `memo: string`
- 出力: 結果の種類 `Updated`、`InvalidMemo`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Memo` の生成
- `SaveRepository.find`, `SaveRepository.update`
- `Save.setMemo`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 今の店の読み取り（`StoreLocator.current` をスコープの `StoreRepository` で）、保存の読み取り（`saves.find`）と、変えた保存の `saves.update`
- ロールバックが起きる条件: なし

## listMySaves

### 概要

利用者の保存を、店の情報と合わせて返す。公開していない店も含む。

### 入出力

- 入力: `userId: UserId`, `categories: Category[] | null`
- 出力: 保存した日の新しい順の、保存（訪問の数を含む）と店の要約の組の列。店の要約は、保存の一覧と地図に出す店の情報と、`Store.savedStatus` の店の状態を持つ

### 使用するドメインの振る舞い・ポート

- `SaveRepository.listByUser`
- `StoreRepository.findManyByIds`
- `Store.savedStatus`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## listMyVisits

### 概要

利用者の訪問履歴を、店の情報と合わせて返す。

### 入出力

- 入力: `userId: UserId`
- 出力: 行った日時の新しい順の、訪問と店の要約（店の ID・店名・最初のリンク・`Store.isPublic` の店か）の組の列

### 使用するドメインの振る舞い・ポート

- `SaveRepository.listByUser`
- `StoreRepository.findManyByIds`
- `Store.isPublic`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getMySave

### 概要

利用者の 1 つの店の保存を返す。店のページで、保存しているかと記録を出すのに使う。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Saved`（保存と、`Store.savedStatus` の店の状態）、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `SaveRepository.find`（今の店の ID で）
- `Store.savedStatus`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getStoreCounts

### 概要

店の保存した人の数と行った人の数を返す。

### 入出力

- 入力: `storeId: StoreId`
- 出力: 結果の種類 `Counts`（`SaveCounts`）、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `SaveRepository.countByStore`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

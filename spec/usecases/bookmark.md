# Bookmark のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/bookmark/](../testcases/bookmark/) が定める。

保存を書くユースケースは `userId` を受け取る。端末にまだ利用者がいなければ、呼び出し側が先に `startGuest`（[account.md](./account.md)）で匿名の利用者を作る。

## saveStore

### 概要

利用者が、公開する店を保存する。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Saved`（保存した今の店の ID）、`AlreadySaved`、`NotPublic`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `Store.isPublic`
- `Save.create`
- `SaveRepository.insert`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。保存 1 件を `SaveRepository.insert` 1 回で確定する。一意性はポートが担保する

## saveStoreByUrl

### 概要

利用者が、店のSNSかサイトのURLで店を保存する。URLを持つ店がなければ、自動で情報を埋めて店を作り、登録の条件で扱いを決める。URLを持つ店が確認待ちなら、保存した人の数で登録を見直す。

### 入出力

- 入力: `userId: UserId`, `url: string`, `name: string | null`, `address: string | null`, `near: GeoPoint | null`（利用者が見ている範囲の中心）
- 出力: 結果の種類 `Saved`（店の ID、新しく作った店か）、`AlreadySaved`（店の ID）、`InvalidUrl`、`Conflict`（やり直しても確定できなかった）

### 使用するドメインの振る舞い・ポート

- `StoreLink.parse`
- `StoreIntake.resolve`（`hints.place: null`、`hints.extraLinks: []`）
- `Store.createFromIntake`（`origin: "userSave"`）, `Store.reconsider`
- `Save.create`
- `StoreRepository.save`, `StoreRepository.findById`
- `SaveRepository.find`, `SaveRepository.insert`, `SaveRepository.countByStore`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- `StoreIntake.resolve` はスコープの前に呼ぶ（外部のサービスを呼ぶため）
- URLを持つ店がなかったとき: 店の作成（`stores.save`、`expectedVersion: null`）と保存の作成（`saves.insert`）を 1 つのスコープで確定する。`LinkConflict` が返ったらロールバックし、その店があるものとしてやり直す
- URLを持つ店があったとき: 保存の作成と、`countByStore` で数え直したうえでの `Store.reconsider` の結果の保存を 1 つのスコープで確定する。店が確認待ちのときだけ、`reconsider` が店を変えなくても `stores.save`（読んだ `version` を渡す）で `version` を進める。確認待ちでない店は書かない。同じ店を同時に保存した 2 人のうち後の書き込みは `VersionConflict` になり、数え直してやり直すので、2 人目の保存で登録の見直しを取りこぼさない。やり直しは 3 回まで
- ロールバックが起きる条件: `stores.save` が `LinkConflict` / `VersionConflict` を返した、`saves.insert` が `AlreadySaved` を返した

## unsaveStore

### 概要

利用者が保存を外す。「行った」とメモも消える。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Unsaved`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `SaveRepository.delete`

### トランザクション境界

- UnitOfWork: 不要。`SaveRepository.delete` 1 回で確定する

## markVisited

### 概要

利用者が「行った」を記録する。保存していない公開する店なら、保存と「行った」を同時に記録する。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Visited`（保存も同時にしたか）、`NotPublic`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`（保存は今の店の ID で探す）, `Store.isPublic`（保存がないとき）
- `SaveRepository.find`, `SaveRepository.update`, `SaveRepository.insert`
- `Save.create`, `Save.markVisited`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。保存 1 件を `SaveRepository.update` か `SaveRepository.insert` の 1 回で確定する。`insert` が `AlreadySaved` を返したら、保存を読み直して `update` する

## unmarkVisited

### 概要

利用者が「行った」を取り消す。保存は残る。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Unvisited`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `SaveRepository.find`, `SaveRepository.update`
- `Save.unmarkVisited`

### トランザクション境界

- UnitOfWork: 不要。`SaveRepository.update` 1 回で確定する

## setMemo

### 概要

利用者が保存にメモを付けるか、消す。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`, `memo: string`（空ならメモを消す）
- 出力: 結果の種類 `Updated`、`InvalidMemo`、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `Memo` の生成
- `SaveRepository.find`, `SaveRepository.update`
- `Save.setMemo`

### トランザクション境界

- UnitOfWork: 不要。`SaveRepository.update` 1 回で確定する

## listMySaves

### 概要

利用者の保存を、店の情報と合わせて返す。公開していない店も含む。

### 入出力

- 入力: `userId: UserId`, `categories: Category[] | null`
- 出力: 保存した日の新しい順の、保存と店の要約の組の列。店の要約は店の状態（`listed`・`closed`・`withdrawn`・`awaiting`（確認待ちか住所待ち）・`rejected` のどれか）を持つ

### 使用するドメインの振る舞い・ポート

- `SaveRepository.listByUser`
- `StoreRepository.findManyByIds`
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getMySave

### 概要

利用者の 1 つの店の保存を、店の情報と合わせて返す。公開していない店の「自分の記録」にも使う。

### 入出力

- 入力: `userId: UserId`, `storeId: StoreId`
- 出力: 結果の種類 `Saved`（保存と、店のリンク・住所を含む店の要約）、`NotSaved`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `SaveRepository.find`（今の店の ID で）
- `ImageStorage.publicUrl`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## getStoreCounts

### 概要

店の保存した人の数と行った人の数を返す。

### 入出力

- 入力: `storeId: StoreId`
- 出力: `SaveCounts`

### 使用するドメインの振る舞い・ポート

- `SaveRepository.countByStore`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## mergeStores

### 概要

管理者が、重複の店を正しい店にまとめる。重複の店のリンクと保存を正しい店に移し、正しい店が確認待ちなら保存した人の数で登録を見直す。

### 入出力

- 入力: `admin: AdminActor`, `sourceId: StoreId`, `sourceVersion: number`, `targetId: StoreId`, `targetVersion: number`
- 出力: 結果の種類 `Merged`、`NotMergeable`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreRepository.findById`, `StoreRepository.save`
- `Store.mergeInto`, `Store.reconsider`
- `SaveRepository.listByStore`, `SaveRepository.insert`, `SaveRepository.update`, `SaveRepository.delete`, `SaveRepository.countByStore`
- `SaveConsolidation.planStoreMerge`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<BookmarkTx>`）
- スコープ: 2 つの店の読み取り、まとめた店の保存（`stores.save` を重複の店、正しい店の順に呼ぶ。重複の店を先に保存してリンクを外してから、正しい店にリンクを足す）、2 つの店の保存の読み取りと計画の `insert`・`update`・`delete`、`countByStore` で数え直したうえでの `Store.reconsider` の結果の保存
- ロールバックが起きる条件: どちらかの `stores.save` が `VersionConflict` か `LinkConflict` を返した、計画の書き込みが失敗した

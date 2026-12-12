# Bookmark

利用者ごとの保存・訪問・メモと、店ごとの保存した人の数・行った人の数を持つ。保存・訪問・メモは本人の記録で、本人だけが読む。人の数は全員が読む。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Save | 保存 | 利用者が店を自分の保存に入れた記録 |
| Visit | 訪問（「行った」） | 利用者が保存した店に行ったという本人の記録。行くたびに 1 件 |
| Memo | メモ | 保存に付ける 1 行の文 |
| Save counts | 人の数 | 店を保存した利用者の数（保存した人の数）と、そのうち訪問が 1 件以上ある利用者の数（行った人の数） |
| Consolidation | まとめ | 2 組の保存を 1 組にすること。端末の記録をアカウントへまとめるときと、重複した店を正しい店にまとめるときに行う |

## 値オブジェクト

### VisitId

- 訪問の ID。UUID の文字列

### Memo

- `OneLineText(100)`（共有カーネル）

### SaveCounts

- フィールド: `saved: number`, `visited: number`
- バリデーション: どちらも 0 以上の整数。`visited <= saved`
- 等価性: 全フィールドが同じ

## エンティティ

### Save（集約ルート）

```ts
type Save = {
  userId: UserId
  storeId: StoreId
  savedAt: Instant
  visits: Visit[]               // visitedAt の古い順
  memo: Memo | null
}

type Visit = { id: VisitId; visitedAt: Instant }
```

識別は `userId` と `storeId` の組。

#### 不変条件

- 同じ `userId` と `storeId` の組の保存は 1 つまで（`SaveRepository` が担保する）
- 訪問は保存の中にだけある。保存を消すと訪問とメモも消える
- 1 つの保存の中で、訪問の `id` は重ならない

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `create` | `userId: UserId`, `storeId: StoreId`, `now: Instant` | `Save` | `savedAt: now`、訪問なし、メモなしの保存を作る |
| `recordVisit` | `save: Save`, `visitId: VisitId`, `now: Instant` | `Save` | `visitedAt: now` の訪問を 1 件足す |
| `removeVisit` | `save: Save`, `visitId: VisitId` | `Result<Save, VisitNotFound>` | その `id` の訪問を消す。なければ `VisitNotFound` |
| `setMemo` | `save: Save`, `memo: Memo \| null` | `Save` | メモを置き換える。`null` で消す |
| `combine` | `primary: Save`, `secondary: Save` | `Save` | 2 つの保存を 1 つにする。`userId` と `storeId` は `primary` の値。`savedAt` は早いほう。`visits` は両方の訪問を合わせ、同じ `id` の訪問は 1 つにする。`memo` は `primary` にあればそれ、なければ `secondary` の値 |

## ドメインサービス

### SaveConsolidation

- 責務: 2 組の保存を、`Save.combine` の規則で 1 組にまとめる計画を作る
- メソッド:
  - `planUserMerge(accountSaves: Save[], guestSaves: Save[], accountUserId: UserId): ConsolidationPlan` — 端末の匿名の利用者の保存を、アカウントの保存にまとめる。同じ店の保存があれば `update` に `combine(アカウントの保存, 端末の保存)`、なければ `insert` に端末の保存の `userId` を `accountUserId` に変えたもの。`delete` は端末の保存すべて
  - `planStoreMerge(targetSaves: Save[], sourceSaves: Save[], targetStoreId: StoreId): ConsolidationPlan` — 重複の店の保存を、正しい店の保存にまとめる。同じ利用者の保存があれば `update` に `combine(正しい店の保存, 重複の店の保存)`、なければ `insert` に重複の店の保存の `storeId` を `targetStoreId` に変えたもの。`delete` は重複の店の保存すべて
  - `ConsolidationPlan = { insert: Save[]; update: Save[]; delete: Array<{ userId: UserId; storeId: StoreId }> }`
- 依存するポート: なし

### SaveRecorder

- 責務: 利用者が店を保存するときに保存を加え、Store の `RegistrationReview` で登録を見直す。利用者が新しく保存するときの確かめ（利用者がいるか・保存できる店か・保存済みか）はここだけが行う。保存を移す（`UserAttachments.moveTo`・`StoreAttachments.moveTo`）ときは `SaveRepository` に直接書く
- メソッド:
  - `add(tx: BookmarkTx, save: Save, store: LiveStore): Result<LiveStore, UnknownUser | NotSavable | AlreadySaved>`: `tx.users.exists(save.userId)` が `false` なら `UnknownUser`。`tx.saves.find(save.userId, store.id)` があれば `AlreadySaved`（保存済みの店は、その後保存できない店になっていても `AlreadySaved`）。`Store.isSavable(store)` でなければ `NotSavable`。`tx.saves.insert(save)` し（`AlreadySaved` ならそれを返す）、`RegistrationReview.apply(tx, store)` の結果を返す
- 依存するポート: `SaveRepository`, `UserDirectory`（`UnitOfWork<BookmarkTx>` のスコープのものを使う。Store の `RegistrationReview` を使う）

## ポート

### SaveRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `find` | `userId: UserId`, `storeId: StoreId` | `Save \| null` |
| `listByUser` | `userId: UserId` | `Save[]` |
| `listByStore` | `storeId: StoreId` | `Save[]` |
| `countByStore` | `storeId: StoreId` | `SaveCounts` |
| `insert` | `save: Save` | `Result<void, AlreadySaved>` |
| `update` | `save: Save` | `Result<void, NotSaved>` |
| `delete` | `userId: UserId`, `storeId: StoreId` | `boolean` |

エラーケース:

| エラー | 意味 |
| --- | --- |
| `AlreadySaved` | 同じ `userId` と `storeId` の保存がすでにある |
| `NotSaved` | 置き換える保存がない |

振る舞いの契約:

- 一意性・整合性
  - `userId` と `storeId` の組の一意性はポートが担保する。`insert` で違反すると `AlreadySaved` を返し、何も書かない
  - `userId` の利用者と `storeId` の店があることは呼び出し側が担保する。アダプターは利用者と店への参照の制約を持ってよい（利用者が保存を加えるときは `SaveRecorder.add` が `UserDirectory` で確かめる。まとめで移す保存は、同じスコープで読んだ保存の利用者のもの）
- 書き込み
  - `update` は同じ組の保存を置き換える。楽観ロックは持たない。読んだ保存を変えて置き換えるときは、`find` と `update` を同じ `UnitOfWork` のスコープで呼ぶ
  - `delete` は消したら `true`、なければ `false`
- クエリ要件
  - `listByUser`: その利用者の保存すべてを、`savedAt` の新しい順、同じなら `storeId` の順
  - `listByStore`: その店の保存すべて。順は決めない
  - `countByStore`: その店の `SaveCounts`。`saved` はその店の保存の数、`visited` はそのうち訪問が 1 件以上ある保存の数。人の数の数え方はここだけが定める
- 並行性: 楽観ロックなし。読んでから置き換える書き込み同士は `UnitOfWork` の直列化で順に並ぶ
- 可視性: 書き込みはすぐに読み取りと数に反映する

## 共有カーネルのポートの実装

- `UserAttachments.moveTo(from, to)` は、2 人の利用者の保存を `SaveRepository.listByUser` で読み、`SaveConsolidation.planUserMerge` の計画を `insert`・`update`・`delete` で書く。スコープの `SaveRepository` を使う
- `StoreAttachments.moveTo(source, target)` は、2 つの店の保存を `SaveRepository.listByStore` で読み、`SaveConsolidation.planStoreMerge` の計画を `insert`・`update`・`delete` で書く。スコープの `SaveRepository` を使う

## トランザクション境界

保存と店をあわせて書くときと、読んだ保存を変えて置き換えるときは `UnitOfWork<BookmarkTx>` を使う。`BookmarkTx = { stores: StoreRepository; savers: SaverCounter; saves: SaveRepository; users: UserDirectory }`（`StoreTx` の項目を含み、Store のサービスに渡せる。`savers` はスコープの `saves` で数える）。読まずに書く 1 回の書き込み（`delete`）は、`SaveRepository` の 1 回の呼び出しで原子性を保つ。どのユースケースが `UnitOfWork` を使うかは [usecases/bookmark.md](../usecases/bookmark.md) が定める。

## ユースケース（概要）

[usecases/bookmark.md](../usecases/bookmark.md) が定める。

- 保存: `saveStore`, `saveStoreByUrl`, `unsaveStore`, `recordVisit`, `deleteVisit`, `setMemo`
- 読む: `listMySaves`, `listMyVisits`, `getMySave`, `getStoreCounts`

# Bookmark

利用者ごとの保存・「行った」・メモと、店ごとの保存した人の数・行った人の数を持つ。保存・「行った」・メモは本人の記録で、本人だけが読む。人の数は全員が読む。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Save | 保存 | 利用者が店を自分の保存に入れた記録。1 人の利用者は 1 つの店を 1 回だけ保存する |
| Visit | 行った | 保存した店に行ったという本人の記録 |
| Memo | メモ | 保存に付ける 1 行の文 |
| Save counts | 人の数 | 店を保存した利用者の数と、そのうち「行った」を記録した利用者の数 |
| Consolidation | まとめ | 2 組の保存を 1 組にすること。端末の記録をアカウントへまとめるときと、重複した店を正しい店にまとめるときに行う |

## 値オブジェクト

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
  visit: { kind: "notVisited" } | { kind: "visited"; visitedAt: Instant }
  memo: Memo | null
}
```

識別は `userId` と `storeId` の組。

#### 不変条件

- 同じ `userId` と `storeId` の組の保存は 1 つまで（`SaveRepository` が担保する）
- 「行った」は保存の中にだけある。保存を消すと「行った」とメモも消える

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `create` | `userId: UserId`, `storeId: StoreId`, `now: Instant` | `Save` | `savedAt: now`、`notVisited`、メモなしの保存を作る |
| `markVisited` | `save: Save`, `now: Instant` | `Save` | `notVisited` なら `visited`（`visitedAt: now`）にする。`visited` ならそのまま返す |
| `unmarkVisited` | `save: Save` | `Save` | `notVisited` にする |
| `setMemo` | `save: Save`, `memo: Memo \| null` | `Save` | メモを置き換える。`null` で消す |
| `combine` | `primary: Save`, `secondary: Save` | `Save` | 2 つの保存を 1 つにする。`userId` と `storeId` は `primary` の値。`savedAt` は早いほう。`visit` は、両方 `visited` なら `visitedAt` の早いほう、片方だけなら `visited` のほう、どちらもなければ `notVisited`。`memo` は `primary` にあればそれ、なければ `secondary` の値 |

## ドメインサービス

### SaveConsolidation

- 責務: 2 組の保存を、`Save.combine` の規則で 1 組にまとめる計画を作る
- メソッド:
  - `planUserMerge(accountSaves: Save[], guestSaves: Save[], accountUserId: UserId): ConsolidationPlan` — 端末の匿名の利用者の保存を、アカウントの保存にまとめる。同じ店の保存があれば `update` に `combine(アカウントの保存, 端末の保存)`、なければ `insert` に端末の保存の `userId` を `accountUserId` に変えたもの。`delete` は端末の保存すべて
  - `planStoreMerge(targetSaves: Save[], sourceSaves: Save[], targetStoreId: StoreId): ConsolidationPlan` — 重複の店の保存を、正しい店の保存にまとめる。同じ利用者の保存があれば `update` に `combine(正しい店の保存, 重複の店の保存)`、なければ `insert` に重複の店の保存の `storeId` を `targetStoreId` に変えたもの。`delete` は重複の店の保存すべて
  - `ConsolidationPlan = { insert: Save[]; update: Save[]; delete: Array<{ userId: UserId; storeId: StoreId }> }`
- 依存するポート: なし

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
  - `userId` の利用者と `storeId` の店があることは呼び出し側が担保する
- 書き込み
  - `update` は同じ組の保存を置き換える。楽観ロックは持たず、後の書き込みが勝つ
  - `delete` は消したら `true`、なければ `false`
- クエリ要件
  - `listByUser`: その利用者の保存すべてを、`savedAt` の新しい順、同じなら `storeId` の順
  - `listByStore`: その店の保存すべて。順は決めない
  - `countByStore`: その店の `SaveCounts`。`saved` はその店の保存の数、`visited` はそのうち `visited` の保存の数。人の数の数え方はここだけが定める
- 並行性: 楽観ロックなし
- 可視性: 書き込みはすぐに読み取りと数に反映する

## トランザクション境界

保存と店をあわせて書くときは `UnitOfWork<BookmarkTx>` を使う。`BookmarkTx = { stores: StoreRepository; saves: SaveRepository }`。保存 1 件だけの書き込みは、`SaveRepository` の 1 回の呼び出しで原子性を保つ。どのユースケースが `UnitOfWork` を使うかは [usecases/bookmark.md](../usecases/bookmark.md) が定める。

## ユースケース（概要）

[usecases/bookmark.md](../usecases/bookmark.md) が定める。

- 保存: `saveStore`, `saveStoreByUrl`, `unsaveStore`, `markVisited`, `unmarkVisited`, `setMemo`
- 読む: `listMySaves`, `getMySave`, `getStoreCounts`
- 管理者: `mergeStores`

# Report

店の誤りの報告と、管理者による処理を持つ。報告できる店は Store の `isReportable` が定める。報告はログインせずに送れる。報告した人は記録しない。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Report | 報告 | 店の情報の誤りを知らせるもの。報告できる店は Store の `isReportable` が定める |
| Report kind | 報告の種類 | 閉店している・情報が違う・店ではない・その他のどれか |
| Resolve | 処理済みにする | 報告に沿って対応を終えたとして、管理者が閉じる。店の操作とは別に確定する（Store は Report に依存しない） |
| Dismiss | 対応しない | 対応が要らないとして閉じる |

## 値オブジェクト

### ReportKind

- 値: `"closed"`（閉店している）、`"wrongInfo"`（名前・住所・カテゴリー・リンクが違う）、`"notAStore"`（店ではない）、`"other"`（その他）

## エンティティ

### Report（集約ルート）

```ts
type Report = {
  id: ReportId
  storeId: StoreId
  kind: ReportKind
  createdAt: Instant
  status:
    | { kind: "open" }
    | { kind: "resolved" }
    | { kind: "dismissed" }
  version: number
}
```

#### 不変条件

- 閉じた報告（`resolved` / `dismissed`）は開き直さない

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `submit` | `id: ReportId`, `storeId: StoreId`, `kind: ReportKind`, `now: Instant` | `Report` | `open` の報告を作る |
| `resolve` | `report: Report` | `Result<Report, AlreadyClosed>` | `open` の報告を `resolved` にする |
| `dismiss` | `report: Report` | `Result<Report, AlreadyClosed>` | `open` の報告を `dismissed` にする |

#### ライフサイクル

```text
（submit）──▶ open ──resolve──▶ resolved（終端）
                  └─dismiss──▶ dismissed（終端）
```

## ポート

### ReportRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: ReportId` | `Report \| null` |
| `insert` | `report: Report` | `void` |
| `save` | `report: Report`, `expectedVersion: number` | `Result<Report, VersionConflict \| NotFound>` |
| `listOpen` | `cursor: string \| null`, `limit: number` | `{ reports: Report[]; nextCursor: string \| null }` |
| `listOpenByStores` | `storeIds: StoreId[]` | `Report[]` |

- `insert` は `version` を 1 にして加える。`id` の重複は呼び出し側が担保する（`IdGenerator` の UUID）
- `save` は保存済みの `version` が `expectedVersion` と同じときだけ置き換え、`version` を 1 増やした報告を返す
- `listOpen`: `open` の報告を `createdAt` の古い順、同じなら `id` の順。`limit` は 1〜100。続きがなければ `nextCursor: null`。カーソルは最後に返した報告の（`createdAt`, `id`）を持ち、続きはそれより後ろから返す（間に閉じた報告があっても、残りを飛ばさない）
- `listOpenByStores`: `storeIds` のどれかの店の `open` の報告を `createdAt` の古い順、同じなら `id` の順。`storeIds` は 1〜100 件
- `storeId` の店があることは呼び出し側が担保する。アダプターは店への参照の制約を持ってよい
- 可視性: 書き込みはすぐに読み取りに反映する

## トランザクション境界

報告の書き込みは 1 件ずつで、`ReportRepository` の 1 回の呼び出しで原子性を保つ。報告を読んで閉じるときは `UnitOfWork<ReportTx>` を使う。`ReportTx = { reports: ReportRepository }`。

## ユースケース（概要）

[usecases/report.md](../usecases/report.md) が定める。

- `submitReport`, `listOpenReports`, `listStoreReports`, `resolveReport`, `dismissReport`

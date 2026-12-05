# Survey

管理者が指定した地域で、場所の検索から店の候補を探し、店を作る自動調査を持つ。調査は地域を絞って行う。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Survey | 自動調査 | 1 つの地域を対象に、場所の検索の結果をページごとに処理する実行 |
| Candidate | 候補 | 場所の検索で見つけた 1 つの場所 |
| Step | 一歩 | 場所の検索の結果を 1 ページ処理すること |
| Created | 作った店 | 候補から新しく作った店 |
| Skipped | 飛ばした候補 | リンクがない、またはすでにある店の候補 |

## 値オブジェクト

### SurveyProgress

- フィールド: `created: number`, `skipped: number`
- バリデーション: どちらも 0 以上の整数
- 等価性: 全フィールドが同じ

## エンティティ

### Survey（集約ルート）

```ts
type Survey = {
  id: SurveyId
  area: Circle
  startedBy: UserId
  startedAt: Instant
  progress: SurveyProgress
  status:
    | { kind: "running"; pageToken: string | null }
    | { kind: "completed"; completedAt: Instant }
    | { kind: "cancelled"; cancelledAt: Instant; cancelledBy: UserId }
    | { kind: "failed"; failedAt: Instant; reason: "directoryUnavailable" }
  version: number
}
```

#### 不変条件

- `running` の自動調査は同時に 1 つまで（`SurveyRepository` が担保する）

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `start` | `id: SurveyId`, `area: Circle`, `admin: AdminActor`, `now: Instant` | `Survey` | `running`（`pageToken: null`）、進み具合 0 の自動調査を作る |
| `advance` | `survey: Survey`, `outcome: { created: number; skipped: number; nextPageToken: string \| null }`, `now: Instant` | `Result<Survey, NotRunning>` | 進み具合に数を足す。`nextPageToken` があれば `running` のまま `pageToken` を置き換える。なければ `completed` にする |
| `fail` | `survey: Survey`, `now: Instant` | `Result<Survey, NotRunning>` | `failed`（`reason: "directoryUnavailable"`）にする |
| `cancel` | `survey: Survey`, `admin: AdminActor`, `now: Instant` | `Result<Survey, NotRunning>` | `running` の自動調査を `cancelled` にする |

#### ライフサイクル

```text
（start）──▶ running ──advance（続きあり）──▶ running
                    ├─advance（続きなし）──▶ completed（終端）
                    ├─cancel──▶ cancelled（終端）
                    └─fail──▶ failed（終端）
```

## ドメインサービス

### CandidateScreening

- 責務: 候補を、店を作るものと飛ばすものに分ける
- メソッド: `screen(place: PlaceMatch, existing: { linkTaken: (key: LinkKey) => boolean; placeTaken: boolean }): { kind: "skip" } | { kind: "create"; primary: StoreLink; extra: StoreLink[] }`
  - `place.links` を `StoreLink.parse` で読み、読めないURLは捨てる
  - 読めたリンクが 1 つもなければ `skip`
  - `placeTaken`（同じ `placeRef` の店がある）か、どれかのリンクの `key` を店が持てば `skip`
  - それ以外は `create`。`primary` は `instagram` のリンクがあれば最初のそれ、なければ最初のリンク。`extra` は残りのリンク
- 依存するポート: なし（すでにある店かどうかは呼び出し側が `StoreRepository` で調べて渡す）

## ポート

### SurveyRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: SurveyId` | `Survey \| null` |
| `insert` | `survey: Survey` | `Result<void, AlreadyRunning>` |
| `save` | `survey: Survey`, `expectedVersion: number` | `Result<Survey, VersionConflict \| NotFound>` |
| `listRunning` | — | `Survey[]` |
| `listRecent` | `limit: number` | `Survey[]` |

- `insert` は `version` を 1 にして加える。`id` の重複は呼び出し側が担保する（`IdGenerator` の UUID）。`running` の自動調査がすでにあれば `AlreadyRunning` を返して何も書かない。同時に呼ばれても `running` は 1 つまで
- `save` は保存済みの `version` が `expectedVersion` と同じときだけ置き換え、`version` を 1 増やした自動調査を返す
- `listRunning`: `running` の自動調査
- `listRecent`: `startedAt` の新しい順、同じなら `id` の順に `limit` 件（1〜50）
- 可視性: 書き込みはすぐに読み取りに反映する

## トランザクション境界

自動調査の書き込みは `SurveyRepository.save` の楽観ロックで原子性を保つ。店の作成との確定の分け方は [usecases/survey.md](../usecases/survey.md) が定める。

## ユースケース（概要）

[usecases/survey.md](../usecases/survey.md) が定める。

- 管理者: `startSurvey`, `cancelSurvey`, `listSurveys`
- ジョブ: `runSurveySteps`

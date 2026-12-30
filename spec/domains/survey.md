# Survey

管理者が指定した地域で、場所の検索から店の候補を探し、店を作る自動調査を持つ。調査は地域を絞って行う。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Survey | 自動調査 | 1 つの地域を対象に、場所の検索の結果をページごとに処理する実行 |
| Candidate | 候補 | 場所の検索で見つけた 1 つの場所 |
| Step | 一歩 | 場所の検索の結果を 1 ページ処理すること |

## エンティティ

### Survey（集約ルート）

```ts
type Survey = {
  id: SurveyId
  area: Circle
  startedAt: Instant
  status:
    | { kind: "running"; pageToken: string | null }
    | { kind: "completed" }
    | { kind: "cancelled" }
    | { kind: "failed" }                  // 場所の検索に届かなかった
  version: number
}
```

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `start` | `id: SurveyId`, `area: Circle`, `now: Instant` | `Survey` | `startedAt: now`、`running`（`pageToken: null`）の自動調査を作る |
| `advance` | `survey: Survey`, `nextPageToken: string \| null` | `Result<Survey, NotRunning>` | `nextPageToken` があれば `running` のまま `pageToken` を置き換える。なければ `completed` にする |
| `fail` | `survey: Survey` | `Result<Survey, NotRunning>` | `failed` にする |
| `isCurrentStep` | `survey: Survey`, `pageToken: string \| null` | `boolean` | `running` で、`pageToken` が今の `pageToken` と同じなら `true`。一歩の結果を書いてよいかはここだけが定める（止められたか、同じページをほかの一歩がすでに進めていれば `false`） |
| `cancel` | `survey: Survey` | `Result<Survey, NotRunning>` | `running` の自動調査を `cancelled` にする |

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
- メソッド: `screen(place: PlaceMatch): { kind: "skip" } | { kind: "create"; primary: StoreLink; extra: StoreLink[] }`
  - `place.links` を `StoreLink.parse` で読み、読めないURLは捨てる
  - 読めたリンクが 1 つもなければ `skip`
  - それ以外は `create`。`primary` は `instagram` のリンクがあれば最初のそれ、なければ最初のリンク。`extra` は残りのリンク
- 依存するポート: なし（すでにある店に当たった候補の扱いは Store の `StoreIntake.accept` が定める）

## ポート

### SurveyRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: SurveyId` | `Survey \| null` |
| `insert` | `survey: Survey` | `void` |
| `save` | `survey: Survey`, `expectedVersion: number` | `Result<Survey, VersionConflict \| NotFound>` |
| `listRunning` | — | `Survey[]` |
| `listRecent` | `limit: number` | `Survey[]` |

- `insert` は `version` を 1 にして加える。`id` の重複は呼び出し側が担保する（`IdGenerator` の UUID）
- `save` は保存済みの `version` が `expectedVersion` と同じときだけ置き換え、`version` を 1 増やした自動調査を返す
- `listRunning`: `running` の自動調査
- `listRecent`: `startedAt` の新しい順、同じなら `id` の順に `limit` 件（1〜50）
- 可視性: 書き込みはすぐに読み取りに反映する

## トランザクション境界

自動調査の書き込みは `SurveyRepository.save` の楽観ロックで原子性を保つ。読んでから書き換えるときと、一歩で作る店と自動調査の進みをあわせて書くときは `UnitOfWork<SurveyTx>` を使う。`SurveyTx = { surveys: SurveyRepository; stores: StoreRepository; savers: SaverCounter }`（`StoreTx` の項目を含み、Store のサービスに渡せる）。

## ユースケース（概要）

[usecases/survey.md](../usecases/survey.md) が定める。

- 管理者: `startSurvey`, `cancelSurvey`, `listSurveys`, `findSurveyAddress`
- ジョブ: `runSurveySteps`

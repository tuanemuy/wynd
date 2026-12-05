# Survey のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/survey/](../testcases/survey/) が定める。

## startSurvey

### 概要

管理者が中心と半径を決めて自動調査を始める。

### 入出力

- 入力: `admin: AdminActor`, `lat: number`, `lng: number`, `radiusMeters: number`
- 出力: 結果の種類 `Started`（自動調査の ID）、`InvalidArea`、`AlreadyRunning`

### 使用するドメインの振る舞い・ポート

- `Circle` の生成
- `Survey.start`
- `SurveyRepository.insert`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。`SurveyRepository.insert` 1 回で確定する。同時に動く自動調査が 1 つまでであることはポートが担保する

## cancelSurvey

### 概要

管理者が動いている自動調査を止める。それまでに作った店は残る。

### 入出力

- 入力: `admin: AdminActor`, `surveyId: SurveyId`, `version: number`
- 出力: 結果の種類 `Cancelled`、`NotRunning`、`VersionConflict`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.findById`, `SurveyRepository.save`
- `Survey.cancel`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。`SurveyRepository.save` の楽観ロックで確定する

## listSurveys

### 概要

管理者に、最近の自動調査の地域・状態・進み具合を返す。

### 入出力

- 入力: `admin: AdminActor`
- 出力: 自動調査の列（新しい順に 20 件）

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.listRecent`（`limit: 20`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## runSurveySteps

### 概要

動いている自動調査を一歩進めるジョブ。1 分ごとに動く。一歩で、場所の検索の結果を 1 ページ処理する。

### 入出力

- 入力: なし
- 出力: なし

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.listRunning`, `SurveyRepository.findById`, `SurveyRepository.save`
- `PlaceDirectory.searchArea`
- `StoreRepository.existsWithPlaceRef`, `StoreRepository.findByLinkKey`, `StoreRepository.save`
- `CandidateScreening.screen`
- `StoreIntake.fill`（`hints.place` に候補の場所、`hints.extraLinks` に残りのリンク）
- `Store.createFromIntake`（`origin: "survey"`）
- `Survey.advance`, `Survey.fail`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要
- 候補ごとに、店を作る前に `SurveyRepository.findById` で自動調査を読み直し、`running` でなければその一歩をやめる
- 候補ごとに、店の作成を `StoreRepository.save` 1 回で確定する。`LinkConflict` が返ったら、その候補を飛ばした数に入れる
- ページを処理し終えてから、進み具合を `SurveyRepository.save` 1 回で確定する（読んだ `version` を渡す）
- `searchArea` が `DirectoryUnavailable` を返したら、`Survey.fail` を `SurveyRepository.save` で確定する
- 店の作成と進み具合を別々に確定する

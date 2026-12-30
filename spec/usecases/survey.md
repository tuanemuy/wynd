# Survey のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/survey/](../testcases/survey/) が定める。

## startSurvey

### 概要

管理者が中心と半径を決めて自動調査を始める。

### 入出力

- 入力: `admin: AdminActor`, `lat: number`, `lng: number`, `radiusMeters: number`
- 出力: 結果の種類 `Started`（自動調査の ID）、`InvalidArea`

### 使用するドメインの振る舞い・ポート

- `Circle` の生成
- `Survey.start`
- `SurveyRepository.insert`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。`SurveyRepository.insert` 1 回で確定する

## cancelSurvey

### 概要

管理者が動いている自動調査を止める。

### 入出力

- 入力: `admin: AdminActor`, `surveyId: SurveyId`
- 出力: 結果の種類 `Cancelled`、`NotRunning`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.findById`, `SurveyRepository.save`
- `Survey.cancel`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<SurveyTx>`）
- スコープ: 自動調査の読み取りと、止めた自動調査の保存（`surveys.save`、読んだ `version` を渡す）
- ロールバックが起きる条件: なし（`runSurveySteps` の一歩との競合は `UnitOfWork` が順に並べる）

## listSurveys

### 概要

管理者に、最近の自動調査の地域と状態を返す。

### 入出力

- 入力: `admin: AdminActor`
- 出力: 自動調査（地域・中心の近くの住所・状態）の列（新しい順に 20 件）。住所が見つからないか、場所の検索に届かなければ、住所は `null`

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.listRecent`（`limit: 20`）
- `PlaceDirectory.addressNear`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## findSurveyAddress

### 概要

管理者に、地図で選んでいる中心の近くの住所を返す。画面が地域名を出すために使う。

### 入出力

- 入力: `admin: AdminActor`, `center: GeoPoint`
- 出力: 住所か `null`（見つからないか、場所の検索に届かない）

### 使用するドメインの振る舞い・ポート

- `PlaceDirectory.addressNear`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## runSurveySteps

### 概要

動いている自動調査を一歩進めるジョブ。1 分ごとに動く。1 回に進める自動調査は 10 件までで、60 秒を過ぎたら次の自動調査を始めない。残りは次の回が進める。一歩で、場所の検索の結果を 1 ページ処理する。

### 入出力

- 入力: なし
- 出力: なし

### 使用するドメインの振る舞い・ポート

- `SurveyRepository.listRunning`, `SurveyRepository.findById`, `SurveyRepository.save`
- `PlaceDirectory.searchArea`
- `CandidateScreening.screen`
- `StoreIntake.fill`（`hints.place` に候補の場所、`hints.extraLinks` に残りのリンク）, `StoreIntake.accept`（`origin: "survey"`）
- `Survey.isCurrentStep`, `Survey.advance`, `Survey.fail`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<SurveyTx>`）。自動調査ごとに 1 つのスコープで一歩を確定する
- `searchArea`、候補の `CandidateScreening.screen` と `StoreIntake.fill` はスコープの前に呼ぶ（外部のサービスを呼ぶため）
- スコープ: 自動調査の読み直し、`Survey.isCurrentStep`（この一歩で使った `pageToken`）の確かめ、候補ごとの `StoreIntake.accept`、進めた自動調査（`advance`）か失敗（`fail`）の保存（`surveys.save`、読んだ `version` を渡す）
- ロールバックが起きる条件: スコープの中で例外が起きた

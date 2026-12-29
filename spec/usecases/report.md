# Report のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/report/](../testcases/report/) が定める。

## submitReport

### 概要

だれでも、店の誤りを報告する。

### 入出力

- 入力: `storeId: StoreId`, `kind: ReportKind`
- 出力: 結果の種類 `Accepted`、`NotReportable`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`（報告は今の店の ID で受ける）, `Store.isReportable`
- `Report.submit`
- `ReportRepository.insert`
- `IdGenerator.newId`, `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。報告 1 件を `ReportRepository.insert` 1 回で確定する

## listOpenReports

### 概要

管理者の確認の一覧に出す、未処理の報告を返す。

### 入出力

- 入力: `admin: AdminActor`, `cursor: string | null`
- 出力: 未処理の報告と、報告の店の要約の組の列（報告の店を開ける）と、続きのカーソル

### 使用するドメインの振る舞い・ポート

- `ReportRepository.listOpen`（`limit: 50`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## listStoreReports

### 概要

管理者が確かめている店の、未処理の報告を返す。その店にまとめた店への報告も含む。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`
- 出力: 店の報告の列

### 使用するドメインの振る舞い・ポート

- `StoreLocator.current`
- `StoreRepository.listMergedInto`
- `ReportRepository.listOpenByStores`

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## resolveReport

### 概要

管理者が報告を処理済みにする。

### 入出力

- 入力: `admin: AdminActor`, `reportId: ReportId`
- 出力: 結果の種類 `Resolved`、`AlreadyClosed`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `ReportRepository.findById`, `ReportRepository.save`
- `Report.resolve`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<ReportTx>`）
- スコープ: 報告の読み取りと、閉じた報告の保存（`reports.save`、読んだ `version` を渡す）
- ロールバックが起きる条件: なし（ほかの書き込みとの競合は `UnitOfWork` が順に並べる）

## dismissReport

### 概要

管理者が報告を、対応しないとして閉じる。

### 入出力

- 入力: `admin: AdminActor`, `reportId: ReportId`
- 出力: 結果の種類 `Dismissed`、`AlreadyClosed`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `ReportRepository.findById`, `ReportRepository.save`
- `Report.dismiss`

### トランザクション境界

- UnitOfWork: 必要（`UnitOfWork<ReportTx>`）
- スコープ: 報告の読み取りと、閉じた報告の保存（`reports.save`、読んだ `version` を渡す）
- ロールバックが起きる条件: なし（ほかの書き込みとの競合は `UnitOfWork` が順に並べる）

# Report のユースケース

振る舞いの結果（結果の種類ごとの条件、エラー）は [testcases/report/](../testcases/report/) が定める。

## submitReport

### 概要

だれでも、公開する店の誤りを報告する。

### 入出力

- 入力: `storeId: StoreId`, `kind: ReportKind`, `note: string | null`
- 出力: 結果の種類 `Accepted`、`InvalidNote`、`NotPublic`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `ReportNote` の生成
- `StoreLocator.current`（報告は今の店の ID で受ける）, `Store.isPublic`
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
- 出力: 報告の列（ID・店の ID・種類・補足・受けた日時）と、続きのカーソル

### 使用するドメインの振る舞い・ポート

- `ReportRepository.listOpen`（`limit: 50`）

### トランザクション境界

- UnitOfWork: 不要（書き込みなし）

## listStoreReports

### 概要

管理者が確かめている店の、未処理の報告を返す。その店にまとめた店への報告も含む。

### 入出力

- 入力: `admin: AdminActor`, `storeId: StoreId`
- 出力: 報告の列（ID・種類・補足・受けた日時）

### 使用するドメインの振る舞い・ポート

- `StoreRepository.listMergedInto`（まとめた店をたどり、その店にまとまったすべての店の ID を集める）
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
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。読んだ報告の `version` を渡して `ReportRepository.save` の楽観ロックで確定する。`VersionConflict` が返ったら報告を読み直して閉じ直す

## dismissReport

### 概要

管理者が報告を、対応しないとして閉じる。

### 入出力

- 入力: `admin: AdminActor`, `reportId: ReportId`
- 出力: 結果の種類 `Dismissed`、`AlreadyClosed`、`NotFound`

### 使用するドメインの振る舞い・ポート

- `ReportRepository.findById`, `ReportRepository.save`
- `Report.dismiss`
- `Clock.now`

### トランザクション境界

- UnitOfWork: 不要。読んだ報告の `version` を渡して `ReportRepository.save` の楽観ロックで確定する。`VersionConflict` が返ったら報告を読み直して閉じ直す

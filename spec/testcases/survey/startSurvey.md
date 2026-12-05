# startSurvey

定義: [usecases/survey.md#startSurvey](../../usecases/survey.md#startsurvey)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-startSurvey-01 | 自動調査はない。管理者 A（`userId: UA`）。今は 2026-12-05T09:00:00Z | `startSurvey(A, 35.6467, 139.7101, 1500)` | `Started`（自動調査の ID S）。`SurveyRepository.findById(S)` は、`area: { center: { lat: 35.6467, lng: 139.7101 }, radiusMeters: 1500 }`、`startedBy: UA`、`startedAt` 09:00:00Z、`progress: { created: 0, skipped: 0 }`、`status: { kind: "running", pageToken: null }`、`version: 1`（`Survey.start`）。`listRunning()` は S だけ |
| TC-survey-startSurvey-02 | 自動調査はない。管理者 A | `startSurvey(A, 35.6467, 139.7101, 6000)` | `InvalidArea`（`Circle` の生成）。`SurveyRepository.listRunning()` は空、`listRecent(50)` も空 |
| TC-survey-startSurvey-03 | `running` の自動調査 S1 がある。管理者 A | `startSurvey(A, 35.6467, 139.7101, 1500)` | `AlreadyRunning`。`SurveyRepository.listRunning()` は S1 だけで、S1 は変わらない |
| TC-survey-startSurvey-04 | 中心 (35.6467, 139.7101)、半径 1500 の自動調査 S1 が `failed`（`reason: "directoryUnavailable"`）になっている。ほかに `running` の自動調査はない | `startSurvey(A, 35.6467, 139.7101, 1500)` | `Started`（S1 とは別の ID S2）。S2 は `running`、`pageToken: null`、進み具合 0。S1 は `failed` のまま（F7 の失敗時の扱い） |

# cancelSurvey

定義: [usecases/survey.md#cancelSurvey](../../usecases/survey.md#cancelsurvey)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-cancelSurvey-01 | `running`（`pageToken: "pg-2"`）、`progress: { created: 2, skipped: 5 }`、`version: 3` の自動調査 S。S がそれまでに作った店 X1（確認待ち）、X2（掲載中・レビュー待ち）がある。管理者 A（`userId: UA`）。今は 2026-12-05T10:00:00Z | `cancelSurvey(A, S, 3)` | `Cancelled`。`SurveyRepository.findById(S)` は `status: { kind: "cancelled", cancelledAt: 10:00:00Z, cancelledBy: UA }`、`progress: { created: 2, skipped: 5 }`、`version: 4`（`Survey.cancel`）。`listRunning()` は空。`StoreRepository.findById` は X1 を確認待ち、X2 を掲載中・レビュー待ちのまま返す |
| TC-survey-cancelSurvey-02 | `completed` の自動調査 S（`version: 7`） | `cancelSurvey(A, S, 7)` | `NotRunning`。S は `completed`、`version: 7` のまま |
| TC-survey-cancelSurvey-03 | `running` の自動調査 S。管理者が `version: 3` で読んだ後に一歩進み、今は `version: 4` | `cancelSurvey(A, S, 3)` | `VersionConflict`。S は `running`、`version: 4` のまま |
| TC-survey-cancelSurvey-04 | ID Z の自動調査はない | `cancelSurvey(A, Z, 1)` | `NotFound` |

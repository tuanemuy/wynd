# cancelSurvey

定義: [usecases/survey.md#cancelSurvey](../../usecases/survey.md#cancelsurvey)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-cancelSurvey-01 | `running`（`pageToken: "pg-2"`）、`version: 3` の自動調査 S。S がそれまでに作った店 X1（管理者がその後に登録しないにした）、X2（掲載中・レビュー待ち）がある。管理者 A | `cancelSurvey(A, S)` | `Cancelled`。`SurveyRepository.findById(S)` は `status: { kind: "cancelled" }`、`version: 4`（`Survey.cancel`）。`listRunning()` は空。`StoreRepository.findById` は X1 を登録しない、X2 を掲載中・レビュー待ちのまま返す |
| TC-survey-cancelSurvey-02 | `completed` の自動調査 S（`version: 7`） | `cancelSurvey(A, S)` | `NotRunning`。S は `completed`、`version: 7` のまま |
| TC-survey-cancelSurvey-05 | `running`（`pageToken: "pg-1"`）、`version: 5` の自動調査 S。`runSurveySteps` の一歩（S を `running`（`pageToken: "pg-2"`） にする）と同時に呼び、直列に並べると一歩が先になる | `cancelSurvey(A, S)` | `Cancelled`。`findById(S)` は `cancelled`、`version: 7` |

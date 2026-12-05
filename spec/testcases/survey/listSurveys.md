# listSurveys

定義: [usecases/survey.md#listSurveys](../../usecases/survey.md#listsurveys)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-listSurveys-01 | 自動調査が 3 件ある。`startedAt` は S1 が 2026-11-01、S2 が 2026-11-02、S3 が 2026-11-03。S3 は `running`（`progress: { created: 3, skipped: 4 }`）、S2 は `cancelled`、S1 は `completed` | `listSurveys(A)` | S3, S2, S1 をこの順で返す。各要素は地域・状態・進み具合を持ち、S3 は `running`、`progress: { created: 3, skipped: 4 }` |

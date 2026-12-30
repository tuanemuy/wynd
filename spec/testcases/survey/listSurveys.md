# listSurveys

定義: [usecases/survey.md#listSurveys](../../usecases/survey.md#listsurveys)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-listSurveys-01 | 自動調査が 3 件ある。`startedAt` は S1 が 2026-11-01、S2 が 2026-11-02、S3 が 2026-11-03。S3 は `running`、S2 は `cancelled`、S1 は `completed` | `listSurveys(A)` | S3, S2, S1 をこの順で返す。各要素は地域と状態を持ち、S3 は `running` |
| TC-survey-listSurveys-02 | 自動調査 S1（中心 L1）と S2（中心 L2）がある。`PlaceDirectory.addressNear` は L1 に住所 "京都府京都市中京区木屋町三条1-2"、L2 に `null` を返す | `listSurveys(A)` | S1 の住所は "京都府京都市中京区木屋町三条1-2"、S2 の住所は `null` |
| TC-survey-listSurveys-03 | 自動調査 S1 がある。`PlaceDirectory.addressNear` が `DirectoryUnavailable` を返す | `listSurveys(A)` | S1 を返す。S1 の住所は `null` |

# findSurveyAddress

定義: [usecases/survey.md#findSurveyAddress](../../usecases/survey.md#findsurveyaddress)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-survey-findSurveyAddress-01 | `PlaceDirectory.addressNear(L)` が住所 "京都府京都市中京区木屋町三条1-2" を返す。管理者 A | `findSurveyAddress(A, L)` | "京都府京都市中京区木屋町三条1-2" |
| TC-survey-findSurveyAddress-02 | `PlaceDirectory.addressNear(L)` が `null` を返す。管理者 A | `findSurveyAddress(A, L)` | `null` |
| TC-survey-findSurveyAddress-03 | `PlaceDirectory.addressNear(L)` が `DirectoryUnavailable` を返す。管理者 A | `findSurveyAddress(A, L)` | `null` |

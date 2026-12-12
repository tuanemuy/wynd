# dismissReport

対象: [usecases/report.md の dismissReport](../../usecases/report.md#dismissreport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-dismissReport-01 | 管理者 A1。未処理の報告 R1（`version: 1`）がある | `dismissReport(A1, R1)` | `Dismissed`。`findById(R1)` は `dismissed`・`version: 2`（`Report.dismiss`）。`listOpen` は R1 を含まない |
| TC-report-dismissReport-02 | 管理者 A1。報告 R1 は処理済みの報告（`version: 2`） | `dismissReport(A1, R1)` | `AlreadyClosed`（`Report.dismiss`）。`findById(R1)` は `resolved`・`version: 2` のまま |
| TC-report-dismissReport-03 | 管理者 A1 と A2。未処理の報告 R1（`version: 1`）がある。A1 の `dismissReport(A1, R1)` と A2 の `resolveReport(A2, R1)` を同時に呼び、直列に並べると A2 が先になる | A1 の `dismissReport(A1, R1)` | A1 は `AlreadyClosed`。`findById(R1)` は A2 が閉じた `resolved`・`version: 2` のまま |

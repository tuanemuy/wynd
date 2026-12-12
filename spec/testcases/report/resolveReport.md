# resolveReport

対象: [usecases/report.md の resolveReport](../../usecases/report.md#resolvereport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-resolveReport-01 | 管理者 A1。未処理の報告 R1（`version: 1`）がある | `resolveReport(A1, R1)` | `Resolved`。`findById(R1)` は `resolved`・`version: 2`（`Report.resolve`）。`listOpen` は R1 を含まない |
| TC-report-resolveReport-02 | 管理者 A1。報告 R1 は対応しないで閉じた報告（`version: 2`） | `resolveReport(A1, R1)` | `AlreadyClosed`（`Report.resolve`）。`findById(R1)` は `dismissed`・`version: 2` のまま |
| TC-report-resolveReport-03 | 管理者 A1 と A2。未処理の報告 R1（`version: 1`）がある。A1 の `resolveReport(A1, R1)` と A2 の `dismissReport(A2, R1)` を同時に呼び、直列に並べると A2 が先になる | A1 の `resolveReport(A1, R1)` | A1 は `AlreadyClosed`。`findById(R1)` は A2 が閉じた `dismissed`・`version: 2` のまま |

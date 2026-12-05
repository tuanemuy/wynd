# dismissReport

対象: [usecases/report.md の dismissReport](../../usecases/report.md#dismissreport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-dismissReport-01 | 管理者 A1（`userId: U1`）。未処理の報告 R1（`version: 1`）がある。`Clock.now` は 2026-05-03T10:00Z | `dismissReport(A1, R1)` | `Dismissed`。`findById(R1)` は `dismissed`（`closedAt: 2026-05-03T10:00Z`、`closedBy: U1`）・`version: 2`（`Report.dismiss`）。`listOpen` は R1 を含まない |
| TC-report-dismissReport-02 | 管理者 A1。報告 R1 は処理済みの報告（`version: 2`） | `dismissReport(A1, R1)` | `AlreadyClosed`（閉じた報告は開き直さない）。`findById(R1)` は `resolved`・`version: 2` のまま |
| TC-report-dismissReport-03 | 管理者 A1（`userId: U1`）と A2（`userId: U2`）。未処理の報告 R1（`version: 1`）がある。A1 の `dismissReport` が R1 を `open`・`version: 1` で読んだ後、保存の前に、A2 の `resolveReport(A2, R1)` が確定する | A1 の `dismissReport(A1, R1)` が続きを処理する | A1 は `AlreadyClosed`（読み直した報告が閉じている）。`findById(R1)` は `closedBy: U2` の `resolved`・`version: 2` のまま |
| TC-report-dismissReport-04 | 管理者 A1。ID が R9 の報告はない | `dismissReport(A1, R9)` | `NotFound` |

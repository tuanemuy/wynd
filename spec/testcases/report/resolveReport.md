# resolveReport

対象: [usecases/report.md の resolveReport](../../usecases/report.md#resolvereport)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-report-resolveReport-01 | 管理者 A1（`userId: U1`）。未処理の報告 R1（`version: 1`）がある。`Clock.now` は 2026-05-03T10:00Z | `resolveReport(A1, R1)` | `Resolved`。`findById(R1)` は `resolved`（`closedAt: 2026-05-03T10:00Z`、`closedBy: U1`）・`version: 2`（`Report.resolve`）。`listOpen` は R1 を含まない |
| TC-report-resolveReport-02 | 管理者 A1。報告 R1 は対応しないで閉じた報告（`version: 2`） | `resolveReport(A1, R1)` | `AlreadyClosed`（閉じた報告は開き直さない）。`findById(R1)` は `dismissed`・`version: 2` のまま |
| TC-report-resolveReport-03 | 管理者 A1（`userId: U1`）と A2（`userId: U2`）。未処理の報告 R1（`version: 1`）がある。A1 の `resolveReport` が R1 を `open`・`version: 1` で読んだ後、保存の前に、A2 の `dismissReport(A2, R1)` が確定する | A1 の `resolveReport(A1, R1)` が続きを処理する | A1 は `AlreadyClosed`（読み直した報告が閉じている）。`findById(R1)` は `closedBy: U2` の `dismissed`・`version: 2` のまま |
| TC-report-resolveReport-04 | 管理者 A1。ID が R9 の報告はない | `resolveReport(A1, R9)` | `NotFound` |

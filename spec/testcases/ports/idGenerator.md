# IdGenerator

定義: [domains/index.md#IdGenerator](../../domains/index.md#idgenerator)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-idGenerator-01 | なし | `newId()` | UUID の文字列（`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` の 16 進）を返す |
| TC-ports-idGenerator-02 | なし | `newId()` を 1000 回呼ぶ | 1000 個の値がすべて異なる |

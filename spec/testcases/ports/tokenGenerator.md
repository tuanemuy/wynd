# TokenGenerator

定義: [domains/account.md#TokenGenerator](../../domains/account.md#tokengenerator)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-tokenGenerator-01 | なし | `generate()` で `{ token, hash }` を得て、`hash(token)` | `hash(token)` が `generate()` の返した `hash` と等しい |
| TC-ports-tokenGenerator-02 | なし | `generate()` | `hash.value` が `token` と異なる |
| TC-ports-tokenGenerator-03 | なし | `generate()` を 1000 回呼ぶ | 1000 個の `token` がすべて異なり、1000 個の `hash` もすべて異なる |
| TC-ports-tokenGenerator-04 | `generate()` で得た `token` を T とする | `hash(T)` を 2 回呼ぶ | 2 つの `TokenHash` が等しい |
| TC-ports-tokenGenerator-05 | `generate()` で得た 2 つのトークンを T1・T2 とする | `hash(T1)` と `hash(T2)` | 2 つの `TokenHash` が異なる |

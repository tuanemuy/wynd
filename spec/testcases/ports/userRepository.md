# UserRepository

定義: [domains/account.md#UserRepository](../../domains/account.md#userrepository)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-ports-userRepository-01 | 利用者なし | `insert(G: guest, id u1, createdAt 10:00)` | ok を返す。`findById(u1)` が G と全フィールドが同じ利用者を返す |
| TC-ports-userRepository-02 | 利用者なし | `insert(M: member, id u1, email "a@example.com", role "member", createdAt 10:00)` | ok を返す。`findById(u1)` と `findByEmail("a@example.com")` がどちらも M と全フィールドが同じ利用者を返す |
| TC-ports-userRepository-03 | 利用者なし | `insert(member, id u1, email "admin@example.com", role "admin")` の後、`findById(u1)` | `role: "admin"` の利用者を返す |
| TC-ports-userRepository-04 | 利用者なし | `findById(u1)` と `findByEmail("a@example.com")` | どちらも null |
| TC-ports-userRepository-05 | `insert` で匿名の利用者 u1 を加えてある | `findByEmail("a@example.com")` | null |
| TC-ports-userRepository-06 | `insert` で匿名の利用者 u1 を加えてある | `insert(匿名の利用者 u2)` | ok を返す。`findById(u1)` と `findById(u2)` がどちらも読める |
| TC-ports-userRepository-07 | `insert` でアカウント u1（email "a@example.com"）を加えてある | `insert(アカウント u2, email "a@example.com")` | `EmailConflict` を返す。`findById(u2)` が null、`findByEmail("a@example.com")` が u1 |
| TC-ports-userRepository-08 | `insert` で匿名の利用者 u1（createdAt 10:00）を加えてある | `insert(匿名の利用者 u1, createdAt 12:00)` | `DuplicateId` を返す。`findById(u1)` が createdAt 10:00 の利用者のまま |
| TC-ports-userRepository-09 | `insert` でアカウント u1（email "a@example.com"）を加えてある | `insert(アカウント u1, email "b@example.com")` | `DuplicateId` を返す。`findById(u1)` の email が "a@example.com"、`findByEmail("b@example.com")` が null |
| TC-ports-userRepository-10 | 利用者なし | アカウント u1 と u2（どちらも email "a@example.com"）の `insert` を同時に呼ぶ | 一方が ok、もう一方が `EmailConflict` を返す。`findByEmail("a@example.com")` が ok を返したほうの利用者を返す |
| TC-ports-userRepository-11 | `insert` で匿名の利用者 u1（createdAt 10:00）を加えてある | `update(アカウント u1, email "a@example.com", role "member", createdAt 10:00)` | ok を返す。`findById(u1)` と `findByEmail("a@example.com")` がどちらもそのアカウントを返す |
| TC-ports-userRepository-12 | `insert` でアカウント u1（email "a@example.com"）を加えてある | `update(u1 の email を "b@example.com" にしたもの)` | ok を返す。`findByEmail("b@example.com")` が u1、`findByEmail("a@example.com")` が null |
| TC-ports-userRepository-13 | `insert` でアカウント u1（email "a@example.com", role "member"）を加えてある | `update(u1 の email を変えずに role "admin" にしたもの)` | ok を返す。`findById(u1)` の role が "admin" |
| TC-ports-userRepository-14 | 利用者なし | `update(匿名の利用者 u1)` | `NotFound` を返す。`findById(u1)` が null |
| TC-ports-userRepository-15 | `insert` でアカウント u1（email "a@example.com"）と匿名の利用者 u2 を加えてある | `update(アカウント u2, email "a@example.com")` | `EmailConflict` を返す。`findById(u2)` が匿名の利用者のまま、`findByEmail("a@example.com")` が u1 |
| TC-ports-userRepository-16 | `insert` でアカウント u1（email "a@example.com", role "member"）を加え、`findById(u1)` で読んだ値を R とする | `update(R の role を "admin" にしたもの)` の後、`update(R)` | どちらも ok を返す。`findById(u1)` の role が "member" |
| TC-ports-userRepository-17 | `insert` でアカウント u1（email "a@example.com"）を加えてある | `delete(u1)` | `true` を返す。`findById(u1)` と `findByEmail("a@example.com")` がどちらも null |
| TC-ports-userRepository-18 | 利用者なし | `delete(u1)` | `false` を返す |
| TC-ports-userRepository-19 | `insert` でアカウント u1（email "a@example.com"）を加え、`delete(u1)` で消してある | `insert(アカウント u2, email "a@example.com")` | ok を返す。`findByEmail("a@example.com")` が u2 |
| TC-ports-userRepository-20 | `insert` でアカウント u1（email "a@example.com", createdAt 10:00）を加えてある | `insert(アカウント u1, email "a@example.com", createdAt 12:00)` | `DuplicateId` を返す。`findById(u1)` が createdAt 10:00 の利用者のまま |
| TC-ports-userRepository-21 | `insert` でアカウント u1（email "a@example.com"）を加えてある | `update(アカウント u2, email "a@example.com")` | `NotFound` を返す。`findById(u2)` が null、`findByEmail("a@example.com")` が u1 |

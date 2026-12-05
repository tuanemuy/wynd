# startGuest

定義: [usecases/account.md#startGuest](../../usecases/account.md#startguest)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-startGuest-01 | 今は 2026-12-05T10:00:00Z | `startGuest()` | userId U とトークン T を返す。`UserRepository.findById(U)` は `{ kind: "guest", id: U, createdAt: 2026-12-05T10:00:00Z }`。`SessionRepository.find(TokenGenerator.hash(T))` は `subject: { kind: "user", userId: U }`、`expiresAt` 2027-12-05T10:00:00Z のセッション（`Session.issueForUser`）。`resolveViewer(T)` は `{ kind: "guest", userId: U }` |

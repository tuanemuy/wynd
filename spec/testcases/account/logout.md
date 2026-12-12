# logout

定義: [usecases/account.md#logout](../../usecases/account.md#logout)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-account-logout-01 | アカウント M が店 S1・S2 を保存している。M は端末 1（トークン T1）と端末 2（トークン T2）でログインしている | `logout(T1)` | `LoggedOut`。`UserSessionRepository.find(hash(T1))` は `null`、`resolveViewer(T1)` は `{ kind: "visitor" }`。`resolveViewer(T2)` は `member`、`userId: M` のまま。`SaveRepository.listByUser(M)` は S1・S2 のまま |

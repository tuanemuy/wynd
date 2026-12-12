# Account

利用者（端末ごとの匿名の利用者とアカウント）・ログイン用のリンク・セッションと、店の人のSNSでのログインを持つ。`AdminActor` と `OwnerActor` を作るのはこのドメインだけ。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| User | 利用者 | シナリオの利用者のうち、記録（保存・訪問・メモ）を持つ人。初めて保存したときに作る。匿名の利用者かアカウントのどちらか |
| Guest | 匿名の利用者 | 端末で初めて保存したときに作る、メールアドレスを持たない利用者 |
| Member | アカウント | メールアドレスを持つ利用者。端末をまたいで記録を引き継ぐ |
| Admin | 管理者 | 管理者の権限を持つアカウント |
| Login link | ログイン用のリンク | メールで送る、一度だけ使えるログインのためのリンク |
| User session | 利用者のセッション | 端末で記録の持ち主として操作できる状態。期限を持たない |
| Owner session | 店の人のセッション | 端末でSNSでログインした店の人として操作できる状態。期限で切れる |
| Owner sign-in | 店の人のログイン | 店の人が店のSNSアカウントでログインすること。ログインできるのは、プロアカウント（共有カーネル）だけ |

## 値オブジェクト

### Email

- フィールド: `value: string`
- バリデーション: 前後の空白を除き、小文字にする。254 文字以下。`@` を 1 つだけ含み、その前が 1 文字以上、その後ろが `.` を含むドメイン
- 等価性: `value` が同じ

### TokenHash

- フィールド: `value: string`
- `TokenGenerator` が、利用者に渡すトークンから作る。トークンそのものは保存しない
- 等価性: `value` が同じ

### OwnerSignInResult

- フィールド: `identity: OwnerIdentity`, `handle: string`（小文字）, `professional: boolean`（共有カーネルの定義でプロアカウントか）
- 等価性: 全フィールドが同じ

## エンティティ

### User（集約ルート）

```ts
type User =
  | { kind: "guest"; id: UserId; createdAt: Instant }
  | { kind: "member"; id: UserId; email: Email; role: "member" | "admin"; createdAt: Instant }
```

#### 不変条件

- 同じ `email` のアカウントは 1 つまで（`UserRepository` が担保する）

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `createGuest` | `id: UserId`, `now: Instant` | `User` | 匿名の利用者を作る |
| `createMember` | `id: UserId`, `email: Email`, `now: Instant` | `User` | `role: "member"` のアカウントを作る |
| `promote` | `user: User`, `email: Email` | `Result<User, AlreadyMember>` | 匿名の利用者を、同じ `id` と `createdAt` の `role: "member"` のアカウントにする。アカウントなら `AlreadyMember` |
| `adminActor` | `user: User` | `AdminActor \| null` | `role: "admin"` のアカウントなら `AdminActor` を返す |

`role` を `"admin"` にする振る舞いは持たない。運営者が運用で付ける。

#### ライフサイクル

匿名の利用者は `promote` でアカウントになるか、ログインのときに記録をアカウントへまとめて消える。アカウントは消えない。

### UserSession（集約ルート）

```ts
type UserSession = {
  tokenHash: TokenHash
  userId: UserId
  createdAt: Instant
}
```

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `issue` | `tokenHash: TokenHash`, `userId: UserId`, `now: Instant` | `UserSession` | 利用者のセッションを作る。期限を持たない |

#### ライフサイクル

発行して、ログアウトしたときに消す。メールのリンクでログインしたときは、その端末の今のセッションと、記録をアカウントへまとめた匿名の利用者のセッションを消す。

### OwnerSession（集約ルート）

```ts
type OwnerSession = {
  tokenHash: TokenHash
  owner: OwnerActor
  createdAt: Instant
  expiresAt: Instant
}
```

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `issue` | `tokenHash: TokenHash`, `result: OwnerSignInResult`, `now: Instant` | `Result<OwnerSession, NotEligible>` | 店の人の資格はプロアカウントであること。`result.professional` が `false` なら `NotEligible`。`OwnerActor`（`identity`, `handle`）を持つセッションを作り、`expiresAt` を `now` の 12 時間後にする |
| `isActive` | `session: OwnerSession`, `now: Instant` | `boolean` | `now < expiresAt`。セッションの期限切れの判定はここだけが定める |

#### 不変条件

- `expiresAt > createdAt`

#### ライフサイクル

発行して、期限が来たら使えなくなる。期限の切れたセッションは `cleanUpAccountTokens` が消す。

### LoginLink（集約ルート）

```ts
type LoginLink = {
  tokenHash: TokenHash
  email: Email
  requestedAt: Instant
  expiresAt: Instant
  status: { kind: "pending" } | { kind: "used"; usedAt: Instant }
}
```

#### 振る舞い

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `issue` | `tokenHash: TokenHash`, `email: Email`, `now: Instant` | `LoginLink` | `expiresAt` を `now` の 15 分後にする |
| `isExpired` | `link: LoginLink`, `now: Instant` | `boolean` | `now >= expiresAt`。リンクの期限切れの判定はここだけが定める |
| `use` | `link: LoginLink`, `now: Instant` | `Result<LoginLink, LinkExpired \| LinkUsed>` | 使用済みなら `LinkUsed`、`isExpired` なら `LinkExpired`。それ以外は `used`（`usedAt: now`）にする |

#### ライフサイクル

```text
（issue）──▶ pending ──use──▶ used（終端）
pending ──期限──▶（use が LinkExpired を返す）
```

期限の切れたリンクと使用済みのリンクは `cleanUpAccountTokens` が消す。

## ドメインサービス

### LoginResolution

- 責務: ログイン用のリンクを使ったときのログイン先を決める
- メソッド: `decide(account: User | null, current: User | null): { kind: "promoteGuest" } | { kind: "createMember" } | { kind: "mergeGuest" } | { kind: "switch" }`
  - `account` はそのアドレスのアカウント、`current` は端末の今の利用者
  - `account` がなく、`current` が匿名の利用者なら `promoteGuest`（匿名の利用者をアカウントにする）
  - `account` がなく、`current` がいないかアカウントなら `createMember`（アカウントを作る）
  - `account` があり、`current` が匿名の利用者なら `mergeGuest`（`account` にログインし、匿名の利用者の記録を `account` にまとめる）
  - `account` があり、`current` がいないかアカウントなら `switch`（`account` にログインする。記録は動かさない）
- 依存するポート: なし

## ポート

### UserRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: UserId` | `User \| null` |
| `findByEmail` | `email: Email` | `User \| null` |
| `insert` | `user: User` | `Result<void, EmailConflict \| DuplicateId>` |
| `update` | `user: User` | `Result<void, EmailConflict \| NotFound>` |
| `delete` | `id: UserId` | `boolean` |

- 一意性: `email` の一意性はポートが担保し、違反すると `EmailConflict` を返して何も書かない。`insert` で `id` が重なれば `DuplicateId`。`id` と `email` の両方が重なるときは `DuplicateId` を返す
- `update` は同じ `id` の利用者を置き換える。なければ、`email` が重なっていても `NotFound`。楽観ロックは持たない
- `delete` は消したら `true`、なければ `false`。その利用者の保存とセッションを消すのは呼び出し側
- 可視性: 書き込みはすぐに読み取りに反映する

### UserSessionRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `find` | `tokenHash: TokenHash` | `UserSession \| null` |
| `insert` | `session: UserSession` | `void` |
| `delete` | `tokenHash: TokenHash` | `void` |
| `deleteByUser` | `userId: UserId` | `number` |

- `delete` はないセッションでも成功する
- `deleteByUser` はその利用者のセッションをすべて消し、消した数を返す
- `tokenHash` の重複は呼び出し側が担保する（`TokenGenerator` が衝突しないトークンを作る）
- `userId` の利用者があることは呼び出し側が担保する。利用者を消すときは、先にその利用者のセッションを消す。アダプターは利用者への参照の制約を持ってよい
- 可視性: 書き込みはすぐに読み取りに反映する

### OwnerSessionRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `find` | `tokenHash: TokenHash` | `OwnerSession \| null` |
| `insert` | `session: OwnerSession` | `void` |
| `deleteExpired` | `now: Instant`, `limit: number` | `number` |

- `find` は期限が切れていても返す。有効かは `OwnerSession.isActive` で判定する
- `deleteExpired` は、`OwnerSession.isActive(session, now)` が `false` のセッションを `limit` 件まで（1〜1000）消し、消した数を返す
- `tokenHash` の重複は呼び出し側が担保する（`TokenGenerator` が衝突しないトークンを作る）
- 可視性: 書き込みはすぐに読み取りに反映する

### LoginLinkRepository

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `insert` | `link: LoginLink` | `void` |
| `find` | `tokenHash: TokenHash` | `LoginLink \| null` |
| `markUsed` | `link: LoginLink` | `Result<void, AlreadyUsed \| NotFound>` |
| `deleteStale` | `now: Instant`, `limit: number` | `number` |

- `insert` の `tokenHash` の重複は呼び出し側が担保する（`TokenGenerator` が衝突しないトークンを作る）
- `markUsed` は、使用済みにしたリンク（`LoginLink.use` の戻り値）を受け取り、保存済みのリンクが `pending` のときだけ置き換える。すでに `used` なら `AlreadyUsed`、その `tokenHash` のリンクがなければ `NotFound` を返して何も書かない。同時に呼ばれても成功するのは 1 回だけ
- `deleteStale` は、`LoginLink.isExpired(link, now)` のリンクと使用済みのリンクを `limit` 件まで（1〜1000）消し、消した数を返す
- 可視性: 書き込みはすぐに読み取りに反映する

### TokenGenerator

- `generate(): { token: string; hash: TokenHash }` — 推測できない 32 バイトの乱数のトークンと、そのハッシュを返す
- `hash(token: string): TokenHash` — 同じトークンに同じハッシュを返す

### Mailer

- `sendLoginLink(email: Email, url: string): Result<void, MailUnavailable>` — ログイン用のリンクをメールで送る。送れなければ `MailUnavailable`

### OwnerIdentityProvider

店の人のログインに使うSNSの窓口。`OwnerProvider` の値ごとにアダプターを置く。

`exchange` の結果の `professional` は、共有カーネルの定義でログインしたアカウントがプロアカウントかを返す。

- `authorizationUrl(provider: OwnerProvider, state: string): string` — そのSNSのログインと連携の許可の画面のURL。ログインの結果は `state` を付けて戻る
- `exchange(provider: OwnerProvider, callback: { kind: "code"; code: string } | { kind: "error"; error: string }): Result<OwnerSignInResult, NotProfessional | SignInDenied | ProviderUnavailable>` — SNSのログインから戻ってきた値から、アカウントを得る。`error` が、SNSがプロアカウントでないことを理由にログインを断ったことを示せば `NotProfessional`、それ以外の `error`（店の人がやめた・許可しなかった）と無効なコード（使用済み・期限切れ・別の連携のもの）は `SignInDenied`、SNSに届かなければ `ProviderUnavailable`。どの `error` がどれに当たるかはSNSごとのアダプターが決める

## トランザクション境界

複数の集約をあわせて書くときは `UnitOfWork<AccountTx>` を使う。`AccountTx = { users: UserRepository; sessions: UserSessionRepository; loginLinks: LoginLinkRepository; attachments: UserAttachments }`。1 つの集約だけの書き込みは、そのリポジトリの 1 回の呼び出しで原子性を保つ。どのユースケースが `UnitOfWork` を使うかは [usecases/account.md](../usecases/account.md) が定める。

## ユースケース（概要）

[usecases/account.md](../usecases/account.md) が定める。

- 利用者: `resolveViewer`, `startGuest`, `requestLoginLink`, `completeLogin`, `logout`
- 店の人: `beginOwnerSignIn`, `signInOwner`, `resolveOwner`
- ジョブ: `cleanUpAccountTokens`

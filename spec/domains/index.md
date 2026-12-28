# ドメイン一覧

| ドメイン | 責務 | ファイル |
| --- | --- | --- |
| Store | 店の公開する情報と掲載の状態と、店の人による本人確認を持ち（Store）、URLから店を探すか作る | [store.md](./store.md) |
| Bookmark | 利用者ごとの保存・訪問・メモと、店ごとの人の数を持つ | [bookmark.md](./bookmark.md) |
| Account | 利用者（匿名・アカウント）・ログイン・セッションと、店の人のSNSでのログインを持つ | [account.md](./account.md) |
| Report | 店の誤りの報告と、その処理を持つ | [report.md](./report.md) |
| Survey | 地域を指定した自動調査の実行を持つ | [survey.md](./survey.md) |

## 依存方向

矢印は「依存する」を表す。循環はない。

```text
Bookmark ──▶ Store
Report  ──▶ Store
Survey  ──▶ Store
```

- Bookmark は Store の店を ID で参照し、保存した人の数で店の登録を見直す（`SaveRecorder` が Store の `RegistrationReview` を使う）
- Account はどのドメインにも依存しない。ログインしたときに端末の記録をアカウントへ移すのは、共有カーネルの `UserAttachments` で行う（Bookmark が実装する）。共有カーネルの `UserDirectory` を実装する
- Bookmark は、保存を加えるときに利用者がいるかを、共有カーネルの `UserDirectory` で確かめる（Account には依存しない）
- Report は Store の店を ID で参照する。Survey は Store の `StoreIntake` で店を作り、`StoreIdentity` ですでにある店を見分ける
- Store はどのドメインにも依存しない。登録の条件に要る保存した人の数は共有カーネルの `SaverCounter` で読み、重複した店をまとめるときの保存は共有カーネルの `StoreAttachments` で移す（どちらも Bookmark が実装する）

## 共有カーネル

すべてのドメインが使う型とポート。どのドメインにも属さない。

### 識別子

| 型 | 定義 |
| --- | --- |
| `StoreId` | 店の ID。UUID の文字列 |
| `UserId` | 利用者の ID。UUID の文字列 |
| `ReportId` | 報告の ID。UUID の文字列 |
| `SurveyId` | 自動調査の ID。UUID の文字列 |
| `Instant` | UTC の日時 |

### 地理

| 型 | フィールド | 規則 |
| --- | --- | --- |
| `GeoPoint` | `lat: number`, `lng: number` | `lat` は -90〜90、`lng` は -180〜180。値で等価 |
| `GeoBounds` | `south: number`, `west: number`, `north: number`, `east: number` | `south <= north`。`west > east` は経度 180 度をまたぐ枠を表す。値で等価 |
| `Circle` | `center: GeoPoint`, `radiusMeters: number` | `radiusMeters` は 100〜5000 の整数。値で等価 |

### 1 行の文

| 型 | フィールド | 規則 |
| --- | --- | --- |
| `OneLineText(max)` | `value: string` | 前後の空白を除いて 1〜`max` 文字で、改行を含まない。前後の空白を除いて空になる入力は「なし」（`null`）として扱う。値で等価 |

### SNSのアカウント

- プロアカウント: SNSが事業用として扱うアカウント（Instagram ではビジネスかクリエイターのアカウント）。SNSのアカウントを読むポートは、この定義でプロアカウントかを判定して `professional: boolean` で返す。判定はSNSごとのアダプターが行い、わからないときは `false`。プロアカウントの定義はここだけが定める。それをどう使うかは、使うドメインの規則が決める

### 操作する人

認可に使う型。Account だけが作り、ほかのドメインは受け取って使う。

| 型 | フィールド | 意味 |
| --- | --- | --- |
| `AdminActor` | `userId: UserId` | 管理者の権限を持つアカウントでログインした人 |
| `OwnerIdentity` | `provider: OwnerProvider`, `accountId: string` | 店の人がログインしたSNSのアカウント。`accountId` はSNSが付ける変わらない ID。値で等価 |
| `OwnerActor` | `identity: OwnerIdentity`, `handle: string` | プロアカウントで、店の人としてログインした人。`handle` はログインした時点のアカウント名で、小文字にそろえる |
| `OwnerProvider` | `"instagram"` | 店の人がログインに使えるSNS |
| `StoreManager` | `{ kind: "admin"; admin: AdminActor } \| { kind: "owner"; owner: OwnerActor }` | 店の情報を直し、閉店を切り替える人 |

### 共通のエラー

ユースケースは業務上の失敗を、呼び出し側が種類を判別できる結果として返す。次の名前はどのドメインでも同じ意味で使う。

| 名前 | 意味 |
| --- | --- |
| `NotFound` | 指定した ID のものがない |
| `Forbidden` | 操作する人に権限がない |
| `VersionConflict` | 読んだ後にほかの人が同じものを変えていた |

### ポート

ポートのメソッドと、ポートを呼ぶドメインサービスのメソッドはすべて非同期で、`Promise` に包んだ値を返す。各ドメインの表とシグネチャは、`Promise` を省いて中身の型を書く。

ポートの契約が引数に範囲（`limit` の 1〜500 など）を定めているとき、範囲を外れた値は呼び出し側の誤りで、ポートは何もせずに例外を投げる。

#### Clock

- `now(): Instant` — 今の日時を返す

#### IdGenerator

- `newId(): string` — 新しい UUID を返す

#### UserDirectory

- `exists(userId: UserId): boolean` — その利用者がいれば `true`。Account が実装する。`UnitOfWork` のスコープの `Tx` に入れて使える

#### SaverCounter

- `count(storeId: StoreId): number` — その店を保存した人の数。Bookmark が `SaveRepository.countByStore` の `saved` で実装する。`UnitOfWork` のスコープの `Tx` に入れて使える

#### UserAttachments

- `moveTo(from: UserId, to: UserId): void` — 利用者の記録（保存）を、別の利用者に移す。Bookmark が実装する。`UnitOfWork` のスコープの `Tx` に入れて使える

#### StoreAttachments

- `moveTo(source: StoreId, target: StoreId): void` — 重複の店に付く利用者の記録（保存）を、正しい店に移す。Bookmark が実装する。`UnitOfWork` のスコープの `Tx` に入れて使える

#### UnitOfWork

スコープ内の書き込みを、全部反映するか 1 つも反映しないかのどちらかにする。共有カーネルはどのドメインのリポジトリも知らない。スコープで使うリポジトリの組（`Tx`）は、使うドメインが定める（Store の `StoreTx` と `StoreMergeTx`、Bookmark の `BookmarkTx`、Account の `AccountTx`、Report の `ReportTx`、Survey の `SurveyTx`）。

- `UnitOfWork<Tx>.run<T>(work: (tx: Tx) => Promise<T>): Promise<T>`
  - `work` が値を返すとコミットし、その値を返す。`work` が例外を投げるとロールバックし、例外を投げ直す
  - スコープ内の書き込みは、同じスコープ内の読み取りにすぐ反映する。コミットするまで、スコープの外の読み取りには反映しない
  - 同時に開いた複数のスコープは、`Tx` の型が違っても、どれかの順に 1 つずつ実行したのと同じ結果になる（直列化可能）。スコープ内のリポジトリの判定（`version` の照合、一意性、`markUsed` の 1 回だけの成功）は、ほかのスコープがコミットした書き込みを含めて行う
  - ほかのスコープとの競合は、`run` が `work` を初めから呼び直すことだけで現れる。スコープ内で読んだ値をもとにした書き込みが、ほかのスコープの確定のせいで `VersionConflict` や一意性の違反になることはない。`work` はスコープの外に書き込まない
  - 呼び直しは 3 回まで（初めの呼び出しを含めて `work` を 4 回まで呼ぶ）。それでもコミットできなければ `Conflict` を投げる。`UnitOfWork` を使うユースケースは、これを結果の種類 `Conflict` として返す（各ユースケースの出力には書かない）
  - ネストしない。スコープの中で `run` を呼ぶと `NestedUnitOfWork` を投げる
  - リポジトリのメソッドが返すエラー（`VersionConflict` など）は、`work` の中で例外に変えて投げるとロールバックになる。返しただけではロールバックしない
- スコープの外でリポジトリを呼ぶと、1 回の呼び出しが 1 つの書き込みとして確定する。その 1 回の呼び出しも、1 つのスコープとして直列化に加わる。競合したら 20 回まで呼び直し、それでも確定できなければ、障害として例外を投げる

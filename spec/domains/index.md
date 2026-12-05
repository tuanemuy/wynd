# ドメイン一覧

| ドメイン | 責務 | ファイル |
| --- | --- | --- |
| Store | 店の公開する情報と掲載の状態、店を管理する人（本人確認）を持ち、URLから店を探すか作る | [store.md](./store.md) |
| Bookmark | 利用者ごとの保存・「行った」・メモと、店ごとの人の数を持つ | [bookmark.md](./bookmark.md) |
| Account | 利用者（匿名・アカウント）・ログイン・セッションと、店の人のSNSでのログインを持つ | [account.md](./account.md) |
| Report | 店の誤りの報告と、その処理を持つ | [report.md](./report.md) |
| Survey | 地域を指定した自動調査の実行を持つ | [survey.md](./survey.md) |

## 依存方向

矢印は「依存する」を表す。循環はない。

```text
Account ──▶ Bookmark ──▶ Store
Report  ──▶ Store
Survey  ──▶ Store
```

- Bookmark は Store の店を ID で参照し、保存した人の数で店の登録を見直す（`Store.reconsider`）。店の統合（`Store.mergeInto`）は保存を移すので Bookmark のユースケースが行う
- Account は、ログインしたときに端末の記録をアカウントへまとめるため、Bookmark の `SaveConsolidation` と `SaveRepository` を使う
- Report と Survey は Store の店を ID で参照する。Survey は Store の `StoreIntake` で店を作る
- Store はどのドメインにも依存しない。登録の条件に要る保存した人の数は、呼び出し側が引数で渡す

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

### 操作する人

認可に使う型。Account だけが作り、ほかのドメインは受け取って使う。

| 型 | フィールド | 意味 |
| --- | --- | --- |
| `AdminActor` | `userId: UserId` | 管理者の権限を持つアカウントでログインした人 |
| `OwnerIdentity` | `provider: OwnerProvider`, `accountId: string` | 店の人がログインしたSNSのアカウント。`accountId` はSNSが付ける変わらない ID。値で等価 |
| `OwnerActor` | `identity: OwnerIdentity`, `handle: string` | 店の人としてログインした人。`handle` はログインした時点のアカウント名で、小文字にそろえる |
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

#### UnitOfWork

スコープ内の書き込みを、全部反映するか 1 つも反映しないかのどちらかにする。共有カーネルはどのドメインのリポジトリも知らない。スコープで使うリポジトリの組（`Tx`）は、使うドメインが定める（Bookmark の `BookmarkTx`、Account の `AccountTx`）。

- `UnitOfWork<Tx>.run<T>(work: (tx: Tx) => Promise<T>): Promise<T>`
  - `work` が値を返すとコミットし、その値を返す。`work` が例外を投げるとロールバックし、例外を投げ直す
  - スコープ内の書き込みは、同じスコープ内の読み取りにすぐ反映する。コミットするまで、スコープの外の読み取りには反映しない
  - ネストしない。スコープの中で `run` を呼ぶと `NestedUnitOfWork` を投げる
  - リポジトリのメソッドが返すエラー（`VersionConflict` など）は、`work` の中で例外に変えて投げるとロールバックになる。返しただけではロールバックしない
- スコープの外でリポジトリを呼ぶと、1 回の呼び出しが 1 つの書き込みとして確定する

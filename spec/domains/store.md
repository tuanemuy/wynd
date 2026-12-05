# Store

店の公開する情報と掲載の状態、店を管理する人（本人確認）を持つ。URLから店を探し、なければ店の情報を自動で埋める。

## ユビキタス言語

| 英語名 | 日本語名 | 定義 |
| --- | --- | --- |
| Store | 店 | 決まった住所があり公式SNSを持つ店や施設。飲食店に限らない |
| StoreLink | リンク | 店の公式SNSのアカウントかサイトを指すURL |
| LinkKey | リンクのキー | 同じアカウント・同じサイトを指すリンクに共通の文字列。店の同一性の手がかり |
| Place | 場所 | 住所と地図上の位置の組 |
| PlaceRef | 場所の参照 | 場所の検索サービスでの場所の識別子 |
| Category | カテゴリー | 店の種類。8 つのうち 1 つ |
| Draft store | 登録されていない店 | 確認待ち・住所待ち・登録しないのどれかの店 |
| Published store | 登録された店 | 掲載中・閉店・掲載をやめたのどれかの店 |
| Merged store | まとめた店 | 重複として正しい店にまとめた店。まとめた先を指すだけで、情報を持たない |
| Current store | 今の店 | ID から、まとめた先をたどって行き着く、まとめた店ではない店 |
| Public store | 公開する店 | 店のページを全員に見せる店。掲載中か閉店の店 |
| Awaiting review | レビュー待ち | 自動で登録し、管理者のレビューを待つ掲載中の店の印 |
| Registration policy | 登録の条件 | 新しく作った店を、掲載中・確認待ち・住所待ちのどれにするかの規則 |
| Intake origin | 作った経路 | 登録の条件で店を作る経路。利用者のURLでの保存か、自動調査 |
| Intake | 受け付け | URLから、それを持つ店を探すか、店の情報を自動で埋めること |
| Verification | 本人確認 | 店の人が、店のリンクのSNSアカウントの持ち主であると確かめたこと |
| Owner | 店の人 | 本人確認した店を管理する、SNSでログインした人 |
| Preview image | プレビュー画像 | 店のURLを貼ったときに出る画像（Open Graph Image）。店の `version` ごとに描く |
| Store photo | 店の写真 | 本人確認した店がプレビュー画像のために上げた写真 |

## 値オブジェクト

### StoreName

- フィールド: `value: string`
- バリデーション: 前後の空白を除いて 1〜100 文字。改行を含まない
- 等価性: `value` が同じ

### Address

- フィールド: `value: string`
- バリデーション: 前後の空白を除いて 1〜200 文字。改行を含まない
- 等価性: `value` が同じ

### Place

- フィールド: `address: Address`, `location: GeoPoint`
- 等価性: `address` と `location` が同じ

### PlaceRef

- フィールド: `value: string`
- バリデーション: 1 文字以上
- 等価性: `value` が同じ

### Category

- 値: `"food"`（ごはん）、`"cafe"`（カフェ・スイーツ）、`"bar"`（お酒）、`"shopping"`（買い物）、`"beauty"`（美容）、`"experience"`（体験・アート）、`"stay"`（泊まる）、`"other"`（その他）

### LinkKind

- 値: `"instagram"`, `"tiktok"`, `"x"`, `"facebook"`, `"youtube"`, `"threads"`, `"website"`
- `OwnerProvider` との対応: `"instagram"` → `"instagram"`

### StoreLink

- フィールド: `kind: LinkKind`, `url: string`（正規化したURL）, `handle: string | null`（SNSのアカウント名。小文字。`website` では `null`）, `key: LinkKey`
- 生成:
  - `StoreLink.parse(raw: string): Result<StoreLink, InvalidUrl>`
    - 前後の空白を除き、`http` か `https` のURLとして読めなければ `InvalidUrl`
    - ホストは小文字にし、先頭の `www.` と `m.` を除く
    - 次の形はSNSのアカウントとして読む。アカウント名は小文字にする

      | ホスト | パスの形 | `kind` | 除くアカウント名 |
      | --- | --- | --- | --- |
      | `instagram.com` | `/{name}` | `instagram` | `p`, `reel`, `reels`, `stories`, `explore`, `accounts`, `tv` |
      | `tiktok.com` | `/@{name}` | `tiktok` | — |
      | `x.com`, `twitter.com` | `/{name}` | `x` | `home`, `i`, `intent`, `share`, `search` |
      | `facebook.com` | `/{name}` | `facebook` | `profile.php`, `share`, `groups`, `events` |
      | `youtube.com` | `/@{name}` | `youtube` | — |
      | `threads.net`, `threads.com` | `/@{name}` | `threads` | — |

      `{name}` は英数字・`.`・`_`・`-` の 1〜50 文字。その後ろのパス・クエリ・フラグメントは捨てる。`url` は `https://{表の最初のホスト}/{パスの形}` の正規形にする
    - それ以外は `website` にする。`url` はクエリとフラグメントを除き、末尾の `/` を除いたもの
  - `StoreLink.forOwner(owner: OwnerActor): StoreLink` — 店の人のSNSアカウントを指すリンク。`provider` に対応する `kind` の正規形のURLを `parse` したもの
- `key`: SNSは `{kind}:{handle}`、`website` は `website:{ホスト}{パス}`
- 等価性: `key` が同じ

### StoreProfile

- フィールド: `iconKey: ImageKey | null`, `bio: string | null`
- バリデーション: `bio` は 1000 文字以下。空文字は `null` にする
- 等価性: 全フィールドが同じ

### ImageKey

- フィールド: `value: string`
- `ImageStorage` が発行する。ほかの手段で作らない
- 等価性: `value` が同じ

### IntakeFacts

URLから自動で埋めた、新しい店の情報。

- フィールド: `links: StoreLink[]`（1 つ以上、`key` が重ならない）, `name: StoreName | null`, `place: Place | null`, `placeRef: PlaceRef | null`, `category: Category`, `profile: StoreProfile | null`, `professional: boolean`（Instagramのプロアカウントのリンクを持つ）
- 店を作る振る舞いは、`IntakeFacts` の各値を店の同じ名前のフィールドに入れる

### StoreFacts

店の人と管理者が直す情報。

- フィールド: `name: StoreName`, `place: Place`, `category: Category`

### PreviewContent

- フィールド: `storeId: StoreId`, `version: number`, `name: StoreName`, `category: Category`, `location: GeoPoint`, `photoKey: ImageKey | null`
- 等価性: 全フィールドが同じ

## エンティティ

### Store（集約ルート）

店は 3 つの形の直和型。

```ts
type Store = DraftStore | PublishedStore | MergedStore

type StoreBase = {
  id: StoreId
  links: StoreLink[]            // 1 つ以上。key が重ならない。先頭は店を作ったときのリンク
  category: Category            // 既定は "other"
  profile: StoreProfile | null
  placeRef: PlaceRef | null
  professional: boolean         // Instagramのプロアカウントのリンクを持つと、受け付けか店の人の登録で確かめた
  createdAt: Instant
  updatedAt: Instant
  version: number               // 1 以上。StoreRepository.save のたびに 1 増える
}

type DraftStore = StoreBase & {
  kind: "draft"
  name: StoreName | null
  status:
    | { kind: "awaitingConfirmation"; place: Place }                     // 確認待ち
    | { kind: "awaitingAddress" }                                        // 住所待ち
    | { kind: "rejected"; rejectedAt: Instant; place: Place | null }     // 登録しない
}

type PublishedStore = StoreBase & {
  kind: "published"
  name: StoreName
  place: Place
  publishedAt: Instant
  status:
    | { kind: "listed"; review: "awaitingReview" | "settled" }  // 掲載中
    | { kind: "closed"; closedAt: Instant }                     // 閉店
    | { kind: "withdrawn"; withdrawnAt: Instant }               // 掲載をやめた
  verification:
    | { kind: "unverified" }
    | { kind: "verified"; owner: OwnerIdentity; verifiedAt: Instant; photoKey: ImageKey | null }
}

type MergedStore = {
  kind: "merged"
  id: StoreId
  mergedInto: StoreId
  mergedAt: Instant
  version: number
}
```

`placeOf(store)` は、登録された店なら `place`、登録されていない店なら `status` の `place`（住所待ちは `null`）、まとめた店なら `null` を返す。

#### 不変条件

- レビュー待ちの店は本人確認していない
- 本人確認した店は、`owner.provider` に対応する `kind` のリンクを 1 つ以上持つ
- `mergedInto` は自分の `id` ではない
- 同じ `LinkKey` を持つ店は 1 つまで（`StoreRepository` が担保する）。まとめた店はリンクを持たない
- 同じ `OwnerIdentity` で本人確認した店は 1 つまで（`StoreRepository` が担保する）

#### 振る舞い

振る舞いは新しい `Store` を返し、受け取った店を変えない。店を変える振る舞いは `updatedAt` を `now` にする。

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `createFromIntake` | `id: StoreId`, `facts: IntakeFacts`, `origin: "userSave" \| "survey"`, `now: Instant` | `DraftStore \| PublishedStore` | `RegistrationPolicy.decide(facts, RegistrationPolicy.saversAtCreation(origin))` の結果で店を作る。掲載中にするときは `review: "awaitingReview"`、`verification: unverified`、`publishedAt: now` |
| `createDraft` | `id: StoreId`, `facts: IntakeFacts`, `now: Instant` | `DraftStore` | `place` があれば確認待ち、なければ住所待ちの店を作る。管理者がURLから加えるときに使う |
| `reconsider` | `store: Store`, `saverCount: number`, `now: Instant` | `Store` | 確認待ちの店で `RegistrationPolicy.decide({ place: 確認待ちの place, professional: store.professional }, saverCount)` が `"listed"` を返せば、レビュー待ちの掲載中にする（`publishedAt: now`、`verification: unverified`）。それ以外の店はそのまま返す |
| `register` | `store: Store`, `admin: AdminActor`, `now: Instant` | `Result<PublishedStore, MissingFacts \| NotRegistrable>` | 登録されていない店を `review: "settled"` の掲載中にする。`name` か `placeOf(store)` がなければ `MissingFacts`。登録された店・まとめた店は `NotRegistrable` |
| `reject` | `store: Store`, `admin: AdminActor`, `now: Instant` | `Result<DraftStore, NotRejectable>` | 確認待ち・住所待ちの店と、`isAdminRemovable` を満たす掲載中・閉店の店を、登録しないにする。`name` と `placeOf(store)` を保つ。それ以外の店は `NotRejectable` |
| `markReviewed` | `store: Store`, `admin: AdminActor` | `Result<PublishedStore, NotAwaitingReview>` | レビュー待ちの掲載中の店を `review: "settled"` にする |
| `editFacts` | `store: Store`, `facts: StoreFacts`, `manager: StoreManager`, `now: Instant` | `Result<Store, Forbidden>` | `name`・場所・`category` を置き換える。住所待ちの店は確認待ちになり、登録しないの店は `place` を置き換える。認可は `canManage` |
| `close` | `store: Store`, `manager: StoreManager`, `now: Instant` | `Result<PublishedStore, Forbidden \| NotClosable>` | 掲載中の店を閉店にする。それ以外は `NotClosable`。認可は `canManage` |
| `reopen` | `store: Store`, `manager: StoreManager` | `Result<PublishedStore, Forbidden \| NotReopenable>` | 閉店の店を `review: "settled"` の掲載中にする。それ以外は `NotReopenable`。認可は `canManage` |
| `withdraw` | `store: Store`, `owner: OwnerActor`, `now: Instant` | `Result<PublishedStore, Forbidden \| NotWithdrawable>` | 掲載中か閉店の店を掲載をやめたにする。掲載をやめた店は `NotWithdrawable`。認可は `isOwnedBy` |
| `restore` | `store: Store`, `owner: OwnerActor` | `Result<PublishedStore, Forbidden \| NotWithdrawn>` | 掲載をやめた店を `review: "settled"` の掲載中にする。認可は `isOwnedBy` |
| `verify` | `store: Store`, `owner: OwnerActor`, `now: Instant` | `Result<PublishedStore, NotClaimable>` | `isClaimableBy` を満たす登録された店を本人確認する。本人確認していなければ `verified`（`photoKey: null`）にし、レビュー待ちなら `settled` にする。同じ `OwnerIdentity` で本人確認済みならそのまま返す |
| `claim` | `store: DraftStore \| null`, `id: StoreId`, `owner: OwnerActor`, `base: IntakeFacts`, `facts: StoreFacts`, `now: Instant` | `Result<PublishedStore, NotClaimable>` | 登録されていない店（`null` は `id` で新しく作る）を、本人確認した `review: "settled"` の掲載中にする。`name`・`place`・`category` は `facts`。`links`・`profile`・`placeRef` は、店があれば店の値に `base` のリンクのうち `key` が重ならないものを足したもの、なければ `base` の値。`professional` は `true`。`store` が `isClaimableBy` を満たさなければ `NotClaimable` |
| `registrationFacts` | `store: DraftStore \| null`, `base: IntakeFacts` | `{ name: StoreName \| null; place: Place \| null; category: Category; profile: StoreProfile \| null }` | 店の人が本人確認と同時に登録するときの、店の情報の初めの値。店があれば、店の値を先に使い、店にない値（`name`・`placeOf(store)`・`profile` が `null`、`category` が `"other"`）だけ `base` の値で埋める。店がなければ `base` の値 |
| `unverify` | `store: Store`, `owner: OwnerActor` | `Result<PublishedStore, Forbidden>` | 本人確認を `unverified` にする。写真も外れる。掲載の状態は変えない。認可は `isOwnedBy` |
| `setPhoto` | `store: Store`, `owner: OwnerActor`, `photoKey: ImageKey \| null`, `now: Instant` | `Result<PublishedStore, Forbidden>` | 本人確認の `photoKey` を置き換える。`null` で外す。認可は `isOwnedBy` |
| `mergeInto` | `source: Store`, `target: Store`, `now: Instant` | `Result<{ source: MergedStore; target: Store }, NotMergeable>` | `source` をまとめた店にし、`source` のリンクのうち `target` にない `key` のものを `target` の `links` の後ろに足す。`target.placeRef` が `null` なら `source` の値にする。`source.professional` が `true` なら `target.professional` も `true` にする。`source` が `isAdminRemovable` を満たさないか、`target` がまとめた店か、同じ店なら `NotMergeable` |
| `isAdminRemovable` | `store: Store` | `boolean` | 管理者が登録しないにしたり、まとめる側にしたりできる店か。まとめた店・本人確認した店・掲載をやめた店でなければ `true` |
| `isPublic` | `store: Store` | `boolean` | 掲載中か閉店の店なら `true` |
| `canManage` | `store: Store`, `manager: StoreManager` | `boolean` | 管理者なら、まとめた店以外で `true`。店の人なら `isOwnedBy` |
| `isOwnedBy` | `store: Store`, `owner: OwnerActor` | `boolean` | 本人確認した登録された店で、`verification.owner` が `owner.identity` と同じなら `true` |
| `isClaimableBy` | `store: Store`, `owner: OwnerActor` | `boolean` | `StoreLink.forOwner(owner)` と同じ `key` のリンクを持ち、本人確認していないか同じ `OwnerIdentity` で本人確認している店なら `true` |
| `googleMapsUrl` | `store: PublishedStore` | `string` | `https://www.google.com/maps/search/?api=1&query=` に `{店名} {住所}` をURLエンコードして付ける |
| `preview` | `store: PublishedStore` | `PreviewContent` | `photoKey` は本人確認した店の写真、本人確認していなければ `null` |

認可を満たさない振る舞いは `Forbidden` を返す。

#### ライフサイクル

```text
（作る）──▶ 確認待ち / 住所待ち / 掲載中（レビュー待ち）
住所待ち ──editFacts──▶ 確認待ち
確認待ち ──reconsider──▶ 掲載中（レビュー待ち）
確認待ち / 住所待ち / 登録しない ──register / claim──▶ 掲載中（レビュー済み）
確認待ち / 住所待ち ──reject──▶ 登録しない
掲載中 / 閉店（本人確認なし）──reject──▶ 登録しない
掲載中（レビュー待ち）──markReviewed / verify──▶ 掲載中（レビュー済み）
掲載中 ──close──▶ 閉店 ──reopen──▶ 掲載中（レビュー済み）
掲載中 / 閉店 ──withdraw──▶ 掲載をやめた ──restore──▶ 掲載中（レビュー済み）
isAdminRemovable を満たす店 ──mergeInto──▶ まとめた店（終端）
```

掲載をやめた店は、`restore` 以外の遷移の前提を満たさない。本人確認（`verification`）は掲載の状態と独立に、`verify` / `claim` で `verified`、`unverify` で `unverified` になる。

## ドメインサービス

### RegistrationPolicy

- 責務: 登録の条件で、店を掲載中・確認待ち・住所待ちのどれにするかを決める
- メソッド:
  - `decide(facts: { place: Place | null; professional: boolean }, saverCount: number): "listed" | "awaitingConfirmation" | "awaitingAddress"` — `place` がなければ `"awaitingAddress"`。`place` があり、`professional` か `saverCount` が 2 以上なら `"listed"`。それ以外は `"awaitingConfirmation"`
  - `saversAtCreation(origin: "userSave" | "survey"): number` — 店を作った時点の保存した人の数。`"userSave"` は 1、`"survey"` は 0
- 依存するポート: なし

### StoreLocator

- 責務: 外から受け取った店の ID を、今の店にする
- メソッド: `current(id: StoreId): { kind: "found"; store: DraftStore | PublishedStore; redirected: boolean } | { kind: "notFound" }`
  - `StoreRepository.findById` で読み、まとめた店なら `mergedInto` をたどる。`redirected` は、1 回でもたどったら `true`
  - 店がないか、10 回たどっても今の店に行き着かなければ `notFound`
- 依存するポート: `StoreRepository`

店の ID を外から受け取って読むだけのユースケースは、`findById` ではなく `current` で店を読む。`version` を受け取って店を書き換えるユースケースは `findById` で読み、まとめた店を `NotFound` として扱う。

### StoreIntake

- 責務: URLから、それを持つ店を探すか、新しい店の情報を自動で埋める
- メソッド:
  - `resolve(link: StoreLink, hints: IntakeHints): { kind: "existing"; store: Store } | { kind: "new"; facts: IntakeFacts }`
    - `IntakeHints = { name: string | null; address: string | null; near: GeoPoint | null; place: PlaceMatch | null; extraLinks: StoreLink[] }`
    - `link.key` を持つ店があれば `existing`
    - なければ `fill(link, hints)` で `new`
  - `fill(link: StoreLink, hints: IntakeHints): IntakeFacts`
    - `LinkProfileSource.fetch(link)` でプロフィールを取る。`SourceUnavailable` なら、プロフィールなしとして続ける
    - `hints.place` があればそれを場所にする。なければ `PlaceDirectory.lookup({ name: hints.name ?? プロフィールの表示名, address: hints.address, text: プロフィールの紹介文, near: hints.near })` で場所を探す。`DirectoryUnavailable` なら、場所なしとして続ける
    - プロフィールにアイコンがあれば `ImageStorage.putFromUrl` で取り込む。失敗したらアイコンなしで続ける
    - `name` は、場所の名前、プロフィールの表示名、`hints.name` の順に、`StoreName` として読める最初のもの
    - `category` は場所の `categoryHint`、なければ `"other"`
    - `professional` はプロフィールの `professional`。プロフィールがなければ `false`
    - `links` は `link` と、`hints.extraLinks` のうち `key` が重ならないもの
  - `prefillForOwner(owner: OwnerActor): IntakeFacts` — `fill(StoreLink.forOwner(owner), すべて null・空のヒント)`
- 依存するポート: `StoreRepository`, `LinkProfileSource`, `PlaceDirectory`, `ImageStorage`

## ポート

### StoreRepository

店を保存し、読み出す。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: StoreId` | `Store \| null` |
| `findByLinkKey` | `key: LinkKey` | `DraftStore \| PublishedStore \| null` |
| `findVerifiedByOwner` | `owner: OwnerIdentity` | `PublishedStore \| null` |
| `findManyByIds` | `ids: StoreId[]` | `Store[]` |
| `existsWithPlaceRef` | `ref: PlaceRef` | `boolean` |
| `listMergedInto` | `id: StoreId` | `StoreId[]` |
| `listListedInBounds` | `bounds: GeoBounds`, `center: GeoPoint`, `categories: Category[] \| null`, `limit: number` | `PublishedStore[]` |
| `searchListedByName` | `query: string`, `limit: number` | `PublishedStore[]` |
| `searchForAdmin` | `query: string`, `limit: number` | `Array<DraftStore \| PublishedStore>` |
| `listReviewQueue` | `cursor: string \| null`, `limit: number` | `{ stores: Array<DraftStore \| PublishedStore>; nextCursor: string \| null }` |
| `isImageReferenced` | `key: ImageKey` | `boolean` |
| `save` | `store: Store`, `expectedVersion: number \| null` | `Result<Store, VersionConflict \| LinkConflict \| VerificationConflict \| DuplicateId \| NotFound>` |

エラーケース:

| エラー | 意味 |
| --- | --- |
| `VersionConflict` | `expectedVersion` が保存済みの `version` と違う |
| `NotFound` | `expectedVersion` が数で、同じ `id` の店がない |
| `LinkConflict { storeId }` | 店のリンクの `key` を、ほかの店がすでに持つ。`storeId` はその店 |
| `VerificationConflict { storeId }` | 同じ `OwnerIdentity` で本人確認したほかの店がある |
| `DuplicateId` | `expectedVersion: null` で、同じ `id` の店がすでにある |

振る舞いの契約:

- 一意性・整合性
  - リンクの `key` の一意性と、本人確認の `OwnerIdentity` の一意性はポートが担保する。違反すると `LinkConflict` / `VerificationConflict` を返し、何も書かない
  - `id` の一意性はポートが担保し、`DuplicateId` を返す
- 保存
  - `expectedVersion: null` は新しい店を加える。`version` を 1 にする
  - `expectedVersion` が数のときは、保存済みの `version` と同じときだけ置き換え、`version` を 1 増やす。店の中身が変わっていなくても増やす
  - 戻り値は保存後の店（増やした `version` を持つ）
- クエリ要件
  - 店名の比べ方と順: 店名と `query` を正規化（NFKC、小文字、カタカナをひらがな）してから比べる。「店名の順」は正規化した店名のコードポイント順
  - `findByLinkKey`: その `key` のリンクを持つ店
  - `listListedInBounds`: 掲載中の店のうち、`place.location` が `bounds` の中（境界上を含む）にあり、`categories` が `null` でなければそのどれかのカテゴリーの店。`center` からの大圏距離の近い順、同じ距離は `id` の順。`limit` 件まで（1〜500）
  - `searchListedByName`: 掲載中の店のうち、店名が `query` を含む店。店名が `query` で始まる店を先、残りを後にし、それぞれの中は店名の順、同じなら `id` の順。`limit` は 1〜20
  - `searchForAdmin`: まとめた店以外で、店名が `query` を含むか、リンクの `key` が `query` を含む店。並びは店名の順で、店名のない店は最後、同じなら `id` の順。`limit` は 1〜50
  - `listReviewQueue`: 確認待ち・住所待ちの店と、レビュー待ちの掲載中の店。`createdAt` の古い順、同じなら `id` の順。`limit` は 1〜100。`nextCursor` を渡すと続きを返し、続きがなければ `null`
  - `existsWithPlaceRef`: まとめた店以外で、`placeRef` がその値の店があれば `true`。状態は問わない
  - `listMergedInto`: `mergedInto` がその `id` の、まとめた店の ID すべて。直接まとめた店だけで、たどらない。順は決めない
  - `isImageReferenced`: `profile.iconKey` か本人確認の `photoKey` がその `key` の店があれば `true`
  - `findManyByIds`: 見つかった店だけを、渡した順に返す
- 並行性: `save` は `expectedVersion` による楽観ロック
- 可視性: 書き込みはすぐに読み取りに反映する

### LinkProfileSource

リンク先のSNSかサイトから、店のプロフィールを取る。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `fetch` | `link: StoreLink` | `Result<LinkProfile \| null, SourceUnavailable>` |

- `LinkProfile = { displayName: string | null; bio: string | null; iconUrl: string | null; professional: boolean }`
- `professional` は、`instagram` のリンクがプロアカウント（ビジネス・クリエイター）のときだけ `true`。ほかの `kind` では常に `false`
- `instagram` のリンクでプロアカウントでなければ、`displayName`・`bio`・`iconUrl` が `null`、`professional: false` の `LinkProfile` を返す。プロアカウントでないアカウントとアカウントがないことは見分けない
- `instagram` 以外のリンクで、リンク先にアカウントやページがないとわかれば `null`
- 取得元に届かない・制限で断られたときは `SourceUnavailable`
- 読み取りだけで、何も書かない

### PlaceDirectory

場所の検索サービス。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `lookup` | `hint: { name: string \| null; address: string \| null; text: string \| null; near: GeoPoint \| null }` | `Result<PlaceMatch \| null, DirectoryUnavailable>` |
| `geocode` | `address: Address` | `Result<GeoPoint \| null, DirectoryUnavailable>` |
| `searchLocations` | `query: string`, `limit: number` | `Result<LocationCandidate[], DirectoryUnavailable>` |
| `searchArea` | `area: Circle`, `pageToken: string \| null` | `Result<{ places: PlaceMatch[]; nextPageToken: string \| null }, DirectoryUnavailable>` |

- `PlaceMatch = { placeRef: PlaceRef; name: StoreName; place: Place; categoryHint: Category | null; links: string[] }`。`links` は場所に登録されたサイトやSNSのURL。`categoryHint` は、場所の種類に当たるカテゴリーがなければ `null`（`"other"` にしない）
- `LocationCandidate = { label: string; kind: "area" | "station"; location: GeoPoint }`
- `lookup`: 手がかりに合う場所を、確かなものが 1 つあるときだけ返す。確かでなければ `null`。`name` と `address` がどちらも `null` なら `null`
- `geocode`: 住所の位置。見つからなければ `null`
- `searchLocations`: 地名と駅を `limit` 件まで（1〜10）。並びは検索サービスの順で、契約は並びを定めない
- `searchArea`: `area` の中の場所を、1 回に最大 20 件。続きがあれば `nextPageToken`
- 届かない・制限で断られたときは `DirectoryUnavailable`
- 読み取りだけで、何も書かない

### ImageStorage

店のアイコンと写真を置く。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `putFromUrl` | `url: string` | `Result<ImageKey, ImageUnavailable \| InvalidImage>` |
| `put` | `bytes: Uint8Array`, `contentType: string` | `Result<ImageKey, InvalidImage>` |
| `read` | `key: ImageKey` | `Uint8Array \| null` |
| `publicUrl` | `key: ImageKey` | `string` |
| `listKeys` | `createdBefore: Instant`, `cursor: string \| null`, `limit: number` | `{ keys: ImageKey[]; nextCursor: string \| null }` |
| `delete` | `key: ImageKey` | `void` |

- `put` / `putFromUrl` は、JPEG・PNG・WebP で 10MiB（10×2^20 バイト）以下の画像だけを受け付け、それ以外は `InvalidImage`。形式はバイト列の中身で判定する。`put` の `contentType` が中身の形式と違えば `InvalidImage`。毎回新しい `ImageKey` を返す
- `putFromUrl` でURLから取れなければ `ImageUnavailable`
- `read` は置いた画像のバイト列。ないか消した後なら `null`
- `publicUrl` は、`read` できる画像をだれでも読めるURL
- `listKeys` は `createdBefore` より前に置いた画像の `ImageKey` を、置いた順に `limit` 件まで（1〜500）。続きがなければ `nextCursor: null`
- `delete` はないキーでも成功する（冪等）
- 書き込みはすぐに `read` と `listKeys` に反映する

### PreviewRenderer

プレビュー画像を描く。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `render` | `content: PreviewContent`, `photo: Uint8Array \| null` | `Uint8Array` |

- 1200×630 の PNG を返す。店名・カテゴリー・`location` の周りの路地らしい地図・wyndのしるしを描き、`photo` があれば写真も描く
- `photo` は JPEG・PNG・WebP を受け付ける。読めないバイト列なら、写真なしで描く
- 同じ引数には同じ画像を返す。何も書かない

## トランザクション境界

店だけを書く書き込みは、`StoreRepository.save` の楽観ロックで原子性を保つ。店とほかの集約をあわせて書く書き込みは、呼び出すドメインの `UnitOfWork` の中で `StoreRepository` を使う。

## ユースケース（概要）

[usecases/store.md](../usecases/store.md) が定める。

- 探す: `findStoresNearby`, `searchDestinations`, `getPublicStore`, `renderStorePreview`
- 管理者: `listReviewQueue`, `getStoreForAdmin`, `searchStoresForAdmin`, `addStoreByUrl`, `registerStore`, `rejectStore`, `markStoreReviewed`（店の統合 `mergeStores` は [usecases/bookmark.md](../usecases/bookmark.md)）
- 管理者と店の人: `editStoreFacts`, `closeStore`, `reopenStore`
- 店の人: `findOwnerStore`, `verifyOwnerStore`, `claimStore`, `withdrawStore`, `restoreStore`, `setStorePhoto`, `unverifyStore`
- ジョブ: `cleanUpImages`

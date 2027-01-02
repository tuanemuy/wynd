# Store

店の公開する情報と掲載の状態と、店の人による本人確認を持つ（Store 集約）。URLから店を探し、なければ店の情報を自動で埋める。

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
| Published store | 掲載を始めた店 | 掲載中・閉店・掲載をやめたのどれかの店 |
| Registered store | 登録された店 | 掲載中か閉店の店。店のページを全員に見せる（公開する） |
| Merged store | まとめた店 | 重複として正しい店にまとめた店。まとめた先を指すだけで、情報を持たない |
| Current store | 今の店 | ID から、まとめた先をたどって行き着く、まとめた店ではない店 |
| Savable store | 保存できる店 | 利用者が新しく保存できる店（`Store.isSavable`） |
| Awaiting review | レビュー待ち | 自動で登録し、管理者のレビューを待つ掲載中の店の印 |
| Registration policy | 登録の条件 | 新しく作った店を、掲載中・確認待ち・住所待ちのどれにするかの規則 |
| Intake origin | 作った経路 | 登録の条件で店を作る経路。利用者のURLでの保存、管理者のURLからの追加、自動調査 |
| Review queue | 管理者が確かめる店 | 管理者が確かめる店（`Store.isInReviewQueue`） |
| Intake | 受け付け | URLから、それを持つ店を探すか、店の情報を自動で埋めること |
| Ownership | 本人確認 | 店の人が、店のリンクのSNSアカウントの持ち主であると確かめた記録。掲載を始めた店が `ownership` として持つ |
| Owner | 店の人 | SNSでログインして、店を本人確認し、管理する人 |
| Preview image | プレビュー画像 | 店のURLを貼ったときに出る画像（Open Graph Image）。画像のURLは店の ID とプレビューの版（`PreviewContent.revision`）を含み、版が変わると新しいURLになる。描く内容は描く時点の店のもの |
| Store photo | 店の写真 | 本人確認した店の人がプレビュー画像のために上げた写真。店の本人確認（`ownership`）が持ち、解除すると外れる |

## 値オブジェクト

### StoreName

- フィールド: `value: string`
- バリデーション: `OneLineText(100)` の規則。「なし」になる入力は店名にしない
- 等価性: `value` が同じ

### Address

- フィールド: `value: string`
- バリデーション: `OneLineText(200)` の規則。「なし」になる入力は住所にしない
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
    - 評価サイトと地図のURLは店のリンクにせず `InvalidUrl`: ホストが `tabelog.com`・`retty.me`・`hotpepper.jp`・`maps.google.com`・`maps.app.goo.gl` か、そのサブドメイン（`s.tabelog.com`・`beauty.hotpepper.jp` など）のもの、ホストが `google.com` か `goo.gl` でパスが `/maps` で始まるもの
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
    - `facebook.com/profile.php` は `id`、`youtube.com/watch` は `v` のクエリが指すものを決めるので、その 1 つだけを `url` と `key` に残す（例: `website:facebook.com/profile.php?id=100011`）。値が英数字・`.`・`_`・`-` の 1〜50 文字でなければ `InvalidUrl`
  - `StoreLink.forOwner(owner: OwnerActor): StoreLink` — 店の人のSNSアカウントを指すリンク。`provider` に対応する `kind` の正規形のURLを `parse` したもの
- `key`: SNSは `{kind}:{handle}`、`website` は `website:{ホスト}{パス}`（クエリを残した `url` では、そのクエリも含む）
- 等価性: `key` が同じ

### SourceFacts

店の出どころの情報。`StoreBase` と `IntakeFacts` が同じ名前で持つ。

- フィールド: `links: StoreLink[]`, `placeRef: PlaceRef | null`, `profile: StoreProfile | null`, `favored: boolean`

### ImageFormat

受け付ける画像の形式。JPEG・PNG・WebP。形式はバイト列の中身で判定する。受け付ける形式はここだけが定める

### StoreProfile

- フィールド: `iconKey: ImageKey | null`, `bio: string | null`
- バリデーション: `bio` は 1000 文字以下。空文字は `null` にする。`iconKey` と `bio` がどちらも `null` のプロフィールは作らない（店の `profile` を `null` にする）
- 等価性: 全フィールドが同じ

### ImageKey

- フィールド: `value: string`
- `ImageStorage` が発行する。ほかの手段で作らない
- 等価性: `value` が同じ

### IntakeFacts

URLから自動で埋めた、新しい店の情報。

- フィールド: `links: StoreLink[]`（1 つ以上、`key` が重ならない）, `name: StoreName | null`, `place: Place | null`, `placeRef: PlaceRef | null`, `category: Category`, `profile: StoreProfile | null`, `favored: boolean`（登録の条件で優遇するアカウントのリンクを持つ）
- 店を作る振る舞いは、`IntakeFacts` の各値を店の同じ名前のフィールドに入れる

### StoreFacts

店の人と管理者が直す情報。

- フィールド: `name: StoreName`, `place: Place`, `category: Category`

### PreviewContent

- フィールド: `storeId: StoreId`, `revision: string`（プレビューの版）, `name: StoreName`, `category: Category`, `address: Address`, `location: GeoPoint`, `photoKey: ImageKey | null`
- `revision` は `name`・`category`・`address`・`location`・`photoKey` から決まる文字列。5 つが同じなら同じ文字列、どれかが違えば違う文字列になる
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
  favored: boolean              // 登録の条件で優遇するアカウント（RegistrationPolicy.favors）のリンクを持つと、受け付けか店の人の登録で確かめた
  createdAt: Instant
  version: number               // 1 以上。StoreRepository.save のたびに 1 増える
}

type DraftStore = StoreBase & {
  kind: "draft"
  name: StoreName | null
  status:
    | { kind: "awaitingConfirmation"; place: Place }                     // 確認待ち
    | { kind: "awaitingAddress" }                                        // 住所待ち
    | { kind: "rejected"; place: Place | null }                          // 登録しない
}

type PublishedStore = StoreBase & {
  kind: "published"
  name: StoreName
  place: Place
} & (
  | { status: { kind: "listed"; review: "awaitingReview" }; ownership: null }                   // 掲載中（レビュー待ち）。本人確認はない
  | { status: { kind: "listed"; review: "settled" } | { kind: "closed" } | { kind: "withdrawn"; wasClosed: boolean }; ownership: Ownership | null } // 掲載中（レビュー済み）・閉店・掲載をやめた。wasClosed はやめる前に閉店だったか
)

type Ownership = {              // 本人確認
  identity: OwnerIdentity
  linkKey: LinkKey              // 本人確認した店の人のリンク（StoreLink.forOwner(owner).key）
  photoKey: ImageKey | null     // プレビュー画像の写真
}

type MergedStore = {
  kind: "merged"
  id: StoreId
  mergedInto: StoreId
  version: number
}

type LiveStore = DraftStore | PublishedStore   // まとめた店ではない店
```

`placeOf(store)` は、掲載を始めた店なら `place`、登録されていない店なら `status` の `place`（住所待ちは `null`）、まとめた店なら `null` を返す。

#### 不変条件

- `mergedInto` は自分の `id` ではない
- `mergedInto` は今の店（まとめた店ではない店）を指す。まとめた店をまとめるときは、その店にまとめていた店の `mergedInto` も、まとめる先に付け替える（`redirect`）
- 同じ `LinkKey` を持つ店は 1 つまで（`StoreRepository` が担保する）。まとめた店はリンクを持たない
- 同じ `OwnerIdentity` の本人確認を持つ店は 1 つまで（`StoreRepository` が担保する）
- 確認待ちの店は店名を持つ（`StoreIntake.fill` は場所があれば場所の名前を店名にする）
- 本人確認を持てるのは掲載を始めた店だけ。レビュー待ちの店は本人確認を持たない（型で表す）
- 本人確認のある店は、`ownership.linkKey` のリンクを持つ（`verify` と `claim` が確かめ、`removeLink` はこのリンクを外さない）

#### 振る舞い

振る舞いは新しい `Store` を返し、受け取った店を変えない。

| 振る舞い | 引数 | 戻り値 | 処理 |
| --- | --- | --- | --- |
| `applyFacts` | `store: LiveStore`, `facts: StoreFacts` | `LiveStore` | `name`・場所・`category` を `facts` に置き換える。住所待ちの店は `RegistrationPolicy.waiting` で確認待ちになり、登録しないの店は `place` を置き換える。店の情報を当てる規則はここだけが定める |
| `listByPolicy` | `store: LiveStore` | `LiveStore` | 登録の条件で掲載中にする: `review: "awaitingReview"`、本人確認なしの掲載中にする。登録の条件で掲載中にした店の形はここだけが定める |
| `createFromIntake` | `id: StoreId`, `facts: IntakeFacts`, `origin: "userSave" \| "admin" \| "survey"`, `now: Instant` | `LiveStore` | `RegistrationPolicy.decide(facts, RegistrationPolicy.saversAtCreation(origin))` の結果で、`createdAt: now` の店を作る。`"listed"` なら登録の条件で掲載中にする |
| `reconsider` | `store: LiveStore`, `saverCount: number` | `LiveStore` | 確認待ちの店で `RegistrationPolicy.decide({ name: store.name, place: 確認待ちの place, favored: store.favored }, saverCount)` が `"listed"` を返せば、登録の条件で掲載中にする。それ以外の店はそのまま返す |
| `register` | `store: LiveStore`, `facts: StoreFacts \| null`, `admin: AdminActor` | `Result<PublishedStore, MissingFacts \| NotRegistrable>` | 登録されていない店を `review: "settled"` の掲載中にする。`facts` があれば `applyFacts` してから登録する。`RegistrationPolicy.hasListingFacts({ name, place: placeOf(store) })` を満たさなければ `MissingFacts`。掲載を始めた店は `NotRegistrable` |
| `reject` | `store: LiveStore`, `admin: AdminActor` | `Result<DraftStore, NotRejectable>` | `isAdminRemovable` を満たす店を登録しないにする。`name` と `placeOf(store)` を保つ。登録しないの店と、`isAdminRemovable` を満たさない店は `NotRejectable` |
| `markReviewed` | `store: LiveStore`, `facts: StoreFacts \| null` | `Result<PublishedStore, NotAwaitingReview>` | レビュー待ちの掲載中の店を `review: "settled"` にする。`facts` があれば `applyFacts` してからにする。管理者のレビューで使う |
| `editFacts` | `store: LiveStore`, `facts: StoreFacts`, `manager: StoreManager` | `Result<LiveStore, Forbidden>` | `applyFacts` する。認可は `canManage` |
| `close` | `store: LiveStore`, `manager: StoreManager` | `Result<PublishedStore, Forbidden \| NotClosable>` | 掲載中の店を閉店にする。それ以外は `NotClosable`。認可は `canManage` |
| `reopen` | `store: LiveStore`, `manager: StoreManager` | `Result<PublishedStore, Forbidden \| NotReopenable>` | 閉店の店を `review: "settled"` の掲載中にする。それ以外は `NotReopenable`。認可は `canManage` |
| `withdraw` | `store: LiveStore`, `owner: OwnerActor` | `Result<PublishedStore, Forbidden \| NotWithdrawable>` | 登録された店を掲載をやめたにする。閉店の店なら `wasClosed: true`。それ以外は `NotWithdrawable`。認可は `isHeldBy` |
| `restore` | `store: LiveStore`, `owner: OwnerActor` | `Result<PublishedStore, Forbidden \| NotWithdrawn>` | 掲載をやめた店を、`wasClosed` なら閉店に、そうでなければ `review: "settled"` の掲載中にする。認可は `isHeldBy` |
| `claim` | `store: DraftStore \| null`, `owner: OwnerActor`, `id: StoreId`, `base: IntakeFacts`, `facts: StoreFacts`, `now: Instant` | `PublishedStore` | 店の人が本人確認と同時に登録する店を、本人確認（`identity: owner.identity`、`linkKey: StoreLink.forOwner(owner).key`、`photoKey: null`）を持つ `review: "settled"` の掲載中にする（`null` は `id` と `createdAt: now` で新しく作る）。`name`・`place`・`category` は `applyFacts` で `facts` から当てる。`links`・`placeRef`・`profile`・`favored` は、店があれば `combineSources(店, base)`、なければ `base` の値 |
| `registrationFacts` | `store: DraftStore \| null`, `base: IntakeFacts` | `{ name: StoreName \| null; place: Place \| null; category: Category; profile: StoreProfile \| null }` | 店の人が本人確認と同時に登録するときの、店の情報の初めの値。`name`・場所は店の値（`name`・`placeOf(store)`）があればそれ、なければ `base` の値。`category` は店の値が `"other"` でなければそれ、そうでなければ `base` の値。`profile` は店があれば `combineSources(店, base)` の `profile`、なければ `base` の値 |
| `mergeInto` | `source: LiveStore`, `target: LiveStore` | `Result<{ source: MergedStore; target: LiveStore }, NotMergeable>` | `source` をまとめた店にし、`target` の `links`・`placeRef`・`profile`・`favored` を `combineSources(target, source)` にする。`source` が `isAdminRemovable` を満たさないか、`target` と同じ店なら `NotMergeable` |
| `combineSources` | `primary: SourceFacts`, `secondary: SourceFacts` | `SourceFacts` | 2 つの店の出どころの情報を合わせる。`links` は `primary` のリンクに `secondary` のリンクのうち `key` が重ならないものを後ろに足したもの。`placeRef`・`profile` は `primary` の値が `null` なら `secondary` の値。`favored` はどちらかが `true` なら `true`。2 つの店の情報を合わせる規則はここだけが定める |
| `addSources` | `store: LiveStore`, `facts: IntakeFacts` | `LiveStore` | `links`・`placeRef`・`profile`・`favored` を `combineSources(store, facts)` にする。住所待ちの店で `facts` に場所があれば、その場所と、店名がなければ `facts.name` を当て、`RegistrationPolicy.waiting` で確認待ちにする。ほかの値は変えない |
| `isAdminRemovable` | `store: LiveStore` | `boolean` | 管理者が登録しないにしたり、まとめる側にしたりできる店か。本人確認（`ownership`）がなく、掲載をやめた店でなければ `true` |
| `locationFor` | `store: LiveStore`, `address: Address` | `GeoPoint \| null` | `placeOf(store)` の住所が `address` と同じならその位置、違うか場所がなければ `null`（`null` なら呼び出し側が `PlaceDirectory.geocode` で位置を決める） |
| `redirect` | `merged: MergedStore`, `target: StoreId` | `MergedStore` | `mergedInto` を `target` にする |
| `isExplorable` | `store: Store` | `boolean` | 周辺と店名の検索に出す店（掲載中の店）なら `true`。周辺に出す店はここだけが定める |
| `isInReviewQueue` | `store: Store` | `boolean` | 管理者が確かめる店（確認待ち・住所待ちの店と、レビュー待ちの掲載中の店）なら `true`。管理者が確かめる店はここだけが定める |
| `isPublic` | `store: Store` | `boolean` | 登録された店（掲載中か閉店）なら `true` |
| `isReportable` | `store: Store` | `boolean` | 誤りを報告できる店（掲載を始めた店。掲載をやめた店を含む）なら `true` |
| `isSavable` | `store: Store` | `boolean` | 保存できる店（登録された店、確認待ち・住所待ちの店）なら `true` |
| `savedStatus` | `store: LiveStore` | `"listed" \| "closed" \| "withdrawn" \| "awaiting" \| "rejected"` | 保存した人に見せる店の状態。掲載中・閉店・掲載をやめた、確認待ちか住所待ち（`"awaiting"`、登録待ち）、登録しない |
| `canManage` | `store: LiveStore`, `manager: StoreManager` | `boolean` | 管理者なら `true`。店の人なら `isHeldBy(store, owner)` |
| `googleMapsUrl` | `store: PublishedStore` | `string` | `https://www.google.com/maps/search/?api=1&query=` に `{店名} {住所}` をURLエンコードして付ける |
| `preview` | `store: PublishedStore` | `PreviewContent` | `photoKey` は本人確認の写真、本人確認がなければ `null` |
| `verify` | `store: PublishedStore`, `owner: OwnerActor` | `Result<PublishedStore, NotClaimable>` | `isClaimableBy(store, owner)` を満たせば、本人確認（`identity: owner.identity`、`linkKey: StoreLink.forOwner(owner).key`、`photoKey: null`）を持たせ、レビュー待ちなら `review: "settled"` にする。同じ `OwnerIdentity` の本人確認があれば店をそのまま返す。満たさなければ `NotClaimable` |
| `setPhoto` | `store: LiveStore`, `owner: OwnerActor`, `photoKey: ImageKey \| null` | `Result<PublishedStore, Forbidden>` | 本人確認の `photoKey` を置き換える。`null` で外す。認可は `isHeldBy` |
| `release` | `store: LiveStore`, `owner: OwnerActor` | `Result<PublishedStore, Forbidden>` | 本人確認を外す（写真も外れる）。掲載の状態は変えない（掲載をやめた店は、本人確認し直した店の人が `restore` するまで掲載をやめたまま）。認可は `isHeldBy` |
| `revokeOwnership` | `store: LiveStore`, `admin: AdminActor` | `Result<PublishedStore, NotRevocable>` | 管理者が、誤りの報告で違うとわかった本人確認を外す（写真も外れる）。掲載の状態は変えない。本人確認がなければ `NotRevocable` |
| `isHeldBy` | `store: LiveStore`, `owner: OwnerActor` | `boolean` | 店の `ownership` があり、`ownership.identity` が `owner.identity` と同じなら `true` |
| `removeLink` | `store: LiveStore`, `key: LinkKey`, `admin: AdminActor` | `Result<LiveStore, NotRemovable>` | 管理者が、誤りの報告などで違うとわかったリンクを外す。外したリンクが `RegistrationPolicy.favorable` を満たせば `favored: false` にする（優遇の元が外したリンクだったかは分からないので、確かめた事実を取り消す）。店がその `key` のリンクを持たない、リンクが 1 つだけ、本人確認した店の人のリンク（`ownership.linkKey`）なら `NotRemovable` |
| `isClaimableBy` | `store: LiveStore`, `owner: OwnerActor` | `boolean` | 店が掲載を始めた店で、`StoreLink.forOwner(owner)` と同じ `key` のリンクを持ち、本人確認がないか同じ `OwnerIdentity` のものなら `true` |

認可を満たさない振る舞いは `Forbidden` を返す。

#### ライフサイクル

```text
（作る）──▶ 確認待ち / 住所待ち / 掲載中（レビュー待ち）
住所待ち ──editFacts / addSources──▶ 確認待ち
確認待ち ──reconsider──▶ 掲載中（レビュー待ち）
確認待ち / 住所待ち / 登録しない ──register / claim──▶ 掲載中（レビュー済み）
（作る）──claim──▶ 掲載中（レビュー済み）
isAdminRemovable を満たす確認待ち・住所待ち・掲載中・閉店の店 ──reject──▶ 登録しない
掲載中（レビュー待ち）──markReviewed / verify──▶ 掲載中（レビュー済み）
掲載中 ──close──▶ 閉店 ──reopen──▶ 掲載中（レビュー済み）
掲載中 / 閉店 ──withdraw──▶ 掲載をやめた ──restore──▶ やめる前の掲載中（レビュー済み）/ 閉店
isAdminRemovable を満たす店 ──mergeInto──▶ まとめた店（終端）
```

本人確認（`ownership`）は、掲載を始めた店で次のように変わる。

```text
本人確認なし ──verify / claim──▶ 本人確認（写真なし）──setPhoto──▶ 本人確認（写真あり / なし）
本人確認 ──release / revokeOwnership──▶ 本人確認なし
```

掲載をやめた店は、上の掲載の状態の遷移のうち `restore` の前提だけを満たす。本人確認の遷移（下）と、情報の直し（`editFacts`）・写真（`setPhoto`）は、掲載をやめた店でもできる。

## ドメインサービス

### RegistrationPolicy

- 責務: 登録の条件で、店を掲載中・確認待ち・住所待ちのどれにするかを決める
- メソッド:
  - `hasListingFacts(facts: { name: StoreName | null; place: Place | null }): boolean` — 掲載に要る情報（店名と場所）がそろっていれば `true`。掲載に要る情報はここだけが定める
  - `decide(facts: { name: StoreName | null; place: Place | null; favored: boolean }, saverCount: number): "listed" | "awaitingConfirmation" | "awaitingAddress"` — `hasListingFacts(facts)` を満たし、`favored` か `saverCount` が 2 以上なら `"listed"`。それ以外は `waiting(place)`
  - `favorable(link: StoreLink): boolean` — 優遇の元になれるリンクか。`link.kind` が `instagram` なら `true`（TikTok やサイトのリンクは、プロアカウントでも優遇しない）
  - `favors(link: StoreLink, professional: boolean): boolean` — `favorable(link)` で `professional` なら `true`。登録の条件で優遇するアカウントは `favorable` と `favors` だけが定める
  - `waiting(place: Place | null): "awaitingConfirmation" | "awaitingAddress"` — `place` があれば `"awaitingConfirmation"`、なければ `"awaitingAddress"`。登録待ちの店を確認待ちと住所待ちに分ける規則はここだけが定める
  - `saversAtCreation(origin: "userSave" | "admin" | "survey"): number` — 店を作った時点の保存した人の数。`"userSave"` は 1、`"admin"` と `"survey"` は 0
- 依存するポート: なし

### StoreLocator

- 責務: 外から受け取った店の ID を、今の店にする
- メソッド: `current(stores: StoreRepository, id: StoreId): { kind: "found"; store: LiveStore; redirected: boolean } | { kind: "notFound" }`
  - `stores.findById` で読み、まとめた店なら `mergedInto` の店を読む（`redirected: true`）
  - 店がないか、`mergedInto` の店が今の店でなければ `notFound`
- 依存するポート: `StoreRepository`

`version` を受け取らずに店の ID を外から受け取るユースケースは、`current` で今の店にしてから、その店と、店に付くもの（保存・報告・保存した人の数）を読み書きする。`version` を受け取って店を書き換えるユースケースは `findById` で読み、まとめた店を `NotFound` として扱う（`mergeStores` の正しい店なら `TargetNotFound`）。

### StoreIntake

- 責務: URLから、それを持つ店を探すか、新しい店の情報を自動で埋める
- メソッド:
  - `resolve(link: StoreLink, hints: IntakeHints): { kind: "existing"; store: LiveStore; facts: IntakeFacts | null } | { kind: "new"; facts: IntakeFacts }`
    - `IntakeHints = { name: string | null; address: string | null; near: GeoPoint | null; place: PlaceMatch | null; extraLinks: StoreLink[] }`
    - `StoreIdentity.findExisting(リポジトリ, [link], null)` で店があれば `existing`（`facts: null`）
    - なければ `fill(link, hints)` で情報を埋め、`StoreIdentity.findExisting(リポジトリ, facts.links, facts.placeRef)` で店があれば `existing`（埋めた `facts` を付ける）。なければ `new`
    - `resolve` は店を書かない。外部のサービスを呼ぶので、`UnitOfWork` のスコープの前に呼ぶ
  - `fill(link: StoreLink, hints: IntakeHints): IntakeFacts`
    - `LinkProfileSource.fetch(link)` でプロフィールを取る。`SourceUnavailable` なら、プロフィールなしとして続ける
    - `hints.place` があればそれを場所にする。なければ `PlaceDirectory.lookup({ name: hints.name ?? プロフィールの表示名, address: hints.address, text: プロフィールの紹介文, near: hints.near })` で場所を探す。`DirectoryUnavailable` なら、場所なしとして続ける
    - プロフィールにアイコンがあれば `ImageStorage.putFromUrl` で取り込む。失敗したらアイコンなしで続ける
    - `name` は、場所の名前、プロフィールの表示名、`hints.name` の順に、`StoreName` として読める最初のもの
    - `category` は場所の `categoryHint`、なければ `"other"`
    - `profile` は、取り込んだアイコンかプロフィールの紹介文があれば `StoreProfile`、どちらもなければ `null`
    - `favored` は `RegistrationPolicy.favors(link, プロフィールの professional)`。プロフィールがなければ `professional` を `false` として扱う
    - `links` は `link` と、`hints.extraLinks` のうち `key` が重ならないもの
  - `accept(tx: StoreTx, link: StoreLink, resolved: resolve の結果, origin: "userSave" | "admin" | "survey"): { store: LiveStore; created: boolean }` — `resolve` の結果（自動調査では `fill` の結果を `new` としたもの）を、スコープの中で確定する。URLと候補の受け付けを確定する規則はここだけが定める
    - `StoreIdentity.findExisting(tx.stores, …)` で読み直す（`existing` で `facts` がなければ `[link]`、それ以外は `facts.links` と `facts.placeRef` で）
    - 店があり、`facts` があれば、`facts.links` のうちほかの店が持つリンク（`StoreRepository.findByLinkKey` が別の店を返すもの）を除いてから `Store.addSources(店, facts)` を `tx.stores.save`（読んだ `version`）で保存し（受け取ったURLを店のリンクに足す）、`RegistrationReview.apply` で見直す。`facts` がなければ店を変えない
    - 店がなく、`facts` もなければ（`resolve` の後に、見つけた店からそのリンクが外された）、`UnitOfWork` の `Conflict` を投げてスコープを終える（呼び直しても同じなので、ユースケースは `Conflict` を返す。利用者がやり直すと `resolve` が情報を埋め直す）
    - 店がなければ `Store.createFromIntake(新しい ID, facts, origin, now)` を `tx.stores.save`（`expectedVersion: null`）で作る（`created: true`）
  - `prefillForOwner(owner: OwnerActor): IntakeFacts` — `fill(StoreLink.forOwner(owner), すべて null・空のヒント)` の結果の `favored` を `RegistrationPolicy.favors(StoreLink.forOwner(owner), true)` にしたもの（店の人はプロアカウントなので、プロフィールが取れなくても変わらない）
- 依存するポート: `StoreRepository`, `LinkProfileSource`, `PlaceDirectory`, `ImageStorage`, `IdGenerator`, `Clock`（`StoreIdentity` と `RegistrationReview` を使う）

### RegistrationReview

- 責務: 確認待ちの店を、保存した人の数で見直す。登録の条件を満たした確認待ちの店を掲載中にすることはここだけが行う
- メソッド: `apply(tx: StoreTx, store: LiveStore): LiveStore` — 店が確認待ちなら `Store.reconsider(store, tx.savers.count(store.id))` し、変わったら `tx.stores.save`（`store.version` を渡す）で保存する。返すのは保存後の店。確認待ちでなければ店を変えない
- 確認待ちの店が掲載中の条件を新たに満たしうる書き込み（店を確認待ちにする、店の `favored` を `true` にする、店を保存した人を増やす）をしたユースケースは、同じスコープでその店に `apply` を呼ぶ。人を減らす書き込み（保存を外す、利用者の記録をまとめる）と、`favored` を `false` にする書き込みは呼ばない
- 依存するポート: `StoreRepository`, `SaverCounter`（スコープのものを使う）

### StoreIdentity

- 責務: リンクと場所の参照から、同じ店としてすでにある店を探す。すでにある店かどうかの判定はここだけが定める
- メソッド: `findExisting(stores: StoreRepository, links: StoreLink[], placeRef: PlaceRef | null): LiveStore | null`
  - `links` の順に、その `key` のリンクを持つ店を探し、最初に見つかった店を返す
  - なければ、`placeRef` があれば `stores.findByPlaceRef` の店を返す。なければ `null`
- 依存するポート: `StoreRepository`

### OwnerStoreFinder

- 責務: SNSでログインした店の人の店と、その本人確認の様子を決める
- メソッド: `find(stores: StoreRepository, owner: OwnerActor): { kind: "owned"; store: PublishedStore } | { kind: "claimable"; store: PublishedStore } | { kind: "unregistered"; store: DraftStore | null } | { kind: "notClaimable"; store: PublishedStore }`
  - `stores.findByOwner(owner.identity)` の店があれば `owned`
  - なければ、`StoreIdentity.findExisting(stores, [StoreLink.forOwner(owner)], null)` で店を探す（店の人の店は、店の人のアカウントのリンクだけで決める。同じ場所の別の店が重複していれば、管理者がまとめる）。店がなければ `unregistered`（`null`）、登録されていない店なら `unregistered`（その店）
  - 掲載を始めた店なら、`Store.isClaimableBy` を満たせば `claimable`、満たさなければ `notClaimable`（その店）
- 依存するポート: `StoreRepository`（`StoreIdentity` を使う）

## ポート

### StoreRepository

店を保存し、読み出す。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `findById` | `id: StoreId` | `Store \| null` |
| `findByLinkKey` | `key: LinkKey` | `LiveStore \| null` |
| `findManyByIds` | `ids: StoreId[]` | `Store[]` |
| `findByPlaceRef` | `ref: PlaceRef` | `LiveStore \| null` |
| `findByOwner` | `owner: OwnerIdentity` | `PublishedStore \| null` |
| `listMergedInto` | `id: StoreId` | `StoreId[]` |
| `listListedInBounds` | `bounds: GeoBounds`, `center: GeoPoint`, `categories: Category[] \| null`, `limit: number` | `{ stores: PublishedStore[]; hasMore: boolean }` |
| `searchListedByName` | `query: string`, `near: GeoPoint \| null`, `limit: number` | `PublishedStore[]` |
| `searchForAdmin` | `query: string`, `limit: number` | `LiveStore[]` |
| `listReviewQueue` | `cursor: string \| null`, `limit: number` | `{ stores: LiveStore[]; nextCursor: string \| null }` |
| `isImageReferenced` | `key: ImageKey` | `boolean` |
| `save` | `store: Store`, `expectedVersion: number \| null` | `Result<Store, VersionConflict \| LinkConflict \| OwnerConflict \| DuplicateId \| NotFound>` |

エラーケース:

| エラー | 意味 |
| --- | --- |
| `VersionConflict` | `expectedVersion` が保存済みの `version` と違う |
| `NotFound` | `expectedVersion` が数で、同じ `id` の店がない |
| `LinkConflict { storeId }` | 店のリンクの `key` を、ほかの店がすでに持つ。`storeId` はその店 |
| `OwnerConflict { storeId }` | 店の本人確認の `OwnerIdentity` の本人確認を、ほかの店がすでに持つ。`storeId` はその店 |
| `DuplicateId` | `expectedVersion: null` で、同じ `id` の店がすでにある |

振る舞いの契約:

- 一意性・整合性
  - リンクの `key` の一意性はポートが担保する。違反すると `LinkConflict` を返し、何も書かない
  - 本人確認の `OwnerIdentity` の一意性はポートが担保する。違反すると `OwnerConflict` を返し、何も書かない（`LinkConflict` にも当たるときは `LinkConflict`）
  - まとめた店の `mergedInto` の先の店があることは、呼び出し側が担保する
  - `id` の一意性はポートが担保し、`DuplicateId` を返す
- 保存
  - `expectedVersion: null` は新しい店を加える。`version` を 1 にする
  - `expectedVersion` が数のときは、保存済みの `version` と同じときだけ置き換え、`version` を 1 増やす。店の中身が変わっていなくても増やす
  - 戻り値は保存後の店（増やした `version` を持つ）
- クエリ要件
  - 店名の比べ方と順: 店名と `query` を正規化（NFKC、小文字、カタカナをひらがな）し、「ヶ」と「ケ」を同じとみなして比べる。「店名の順」は正規化した店名のコードポイント順
  - リンクの比べ方: 正規化した `query` を、リンクの `key` と比べる（`key` は大文字を持たない）
  - `findByLinkKey`: その `key` のリンクを持つ店
  - `listListedInBounds`: `Store.isExplorable` を満たす店のうち、`place.location` が `bounds` の中（境界上を含む）にあり、`categories` が `null` でなければそのどれかのカテゴリーの店。`center` からの大圏距離の近い順、同じ距離は `id` の順。`limit` 件まで（1〜500）。条件に合う店がほかにもあれば `hasMore: true`
  - `searchListedByName`: `Store.isExplorable` を満たす店のうち、`query` を空白で区切ったどの語も店名か住所に含み、1 つ以上の語を店名に含む店（語の分け方は `PlaceDirectory.searchLocations` と同じ）。住所では、空白と見えない字を除いて比べ、住所の先頭の都道府県・郡・市区町村（都道府県から書いた同じ先頭を、もう一度書いた所も）の名前の途中から始まる語は含むとみなさない（「京都」は「東京都」に、「津市」は「大津市」に含まれない）。住所も店名と同じに正規化して比べる。店名が `query` と同じ店、`query` で始まる店、残りの順に並べる。それぞれの中は、`near` があれば大圏距離の近い順、次に店名の順、同じなら `id` の順。`limit` は 1〜20
  - `searchForAdmin`: まとめた店以外で、店名が `query` を含むか、リンクの `key` が `query` を含む店。並びは店名の順で、店名のない店は最後、同じなら `id` の順。`limit` は 1〜50
  - `listReviewQueue`: `Store.isInReviewQueue` を満たす店。`createdAt` の古い順、同じなら `id` の順。`limit` は 1〜100。`nextCursor` を渡すと続きを返し、続きがなければ `null`。カーソルは最後に返した店の（`createdAt`, `id`）を持ち、続きはそれより後ろから返す（間に条件から外れた店があっても、残りを飛ばさない）
  - `findByPlaceRef`: まとめた店以外で、`placeRef` がその値の店。状態は問わない。複数あれば `createdAt` の古い店、同じなら `id` の順で最初の店
  - `listMergedInto`: `mergedInto` がその `id` の、まとめた店の ID すべて。順は決めない
  - `findByOwner`: 本人確認の `identity` がその値の店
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
- `professional` は、共有カーネルの定義でプロアカウントか
- `instagram` のリンクでプロアカウントでなければ、`displayName`・`bio`・`iconUrl` が `null`、`professional: false` の `LinkProfile` を返す。プロアカウントでないアカウントとアカウントがないことは見分けない
- `instagram` 以外のリンクには取得元を持たず、いつも `null` を返す（自動で埋める取得元は、Instagram の Business Discovery API と `PlaceDirectory` だけ）
- 取得元に届かない・制限で断られたときは `SourceUnavailable`
- 読み取りだけで、何も書かない

### PlaceDirectory

場所の検索サービス。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `lookup` | `hint: { name: string \| null; address: string \| null; text: string \| null; near: GeoPoint \| null }` | `Result<PlaceMatch \| null, DirectoryUnavailable>` |
| `geocode` | `address: Address` | `Result<GeoPoint \| null, DirectoryUnavailable>` |
| `searchLocations` | `query: string`, `near: GeoPoint \| null`, `limit: number` | `Result<LocationCandidate[], DirectoryUnavailable>` |
| `searchArea` | `area: Circle`, `pageToken: string \| null` | `Result<{ places: PlaceMatch[]; nextPageToken: string \| null }, DirectoryUnavailable>` |
| `addressNear` | `point: GeoPoint` | `Result<Address \| null, DirectoryUnavailable>` |

- `PlaceMatch = { placeRef: PlaceRef; name: StoreName; place: Place; categoryHint: Category | null; links: string[] }`。`links` は場所に登録されたサイトやSNSのURL。`categoryHint` は、場所の種類に当たるカテゴリーがなければ `null`（`"other"` にしない）
- `LocationCandidate = { label: string; kind: "prefecture" | "municipality" | "area" | "station"; area: string; location: GeoPoint; radiusMeters: number }`。`area` の種類は町など市区町村の中の地名。項目の `area` は、それがある都道府県・郡・市区町村を大きい順に続けた名前で、都道府県とわからないときは空。同じ市区町村に同じ名前の駅が離れて 2 つ以上あるときは、その駅の `area` に最も近い町の名前まで続ける。`radiusMeters` は `location` を中心にそのおおよそが入る円の半径で、町と駅は 1000
- `lookup`: 手がかりに合う場所を、確かなものが 1 つあるときだけ返す。確かでなければ `null`。`name` と `address` がどちらも `null` なら `null`
- `geocode`: 住所の位置。漢数字と算用数字、「丁目」と「-」、都道府県の有無だけが違う住所は、同じ住所とみなす。番地の後の建物・階・部屋は使わない。見つからなければ `null`
- `searchLocations`: 地名と駅を `limit` 件まで（1〜10）
  - 合うもの: `query` を空白で区切ったどの語も、次のどれかに当たり、1 つ以上の語が名前か続けた形に当たるもの
    - 名前: 名前か、わかればその読みに、語が含まれる
    - `area`: 語が、`area` の部分（都道府県・郡・市区町村と、駅に続けた町）の 1 つか、隣り合う部分を続けたものと同じ（「高崎 本町」「群馬県高崎市 本町」）。1 つの部分なら、わかればその読みでも当たる
    - 続けた形: `area` の先頭か途中の部分から名前まで続けたものが、語で始まる（「高崎市本町」）。`area` の中で終わる語は、続けた形に当たらない。駅では、都道府県か市区町村までで止めて名前に続けてもよい（「兵庫県尼崎駅」）
  - `area` と続けた形では、郡を除く部分それぞれの「都」「道」「府」「県」「市」「区」「町」「村」と、郡と、市の中の区の部分を省ける（「群馬高崎本町」「長野県軽井沢町長倉」）。末尾を省いた続けた形は、全体が語と同じときだけ当たる（「岡山市」は、「岡山」に「市岡駅」を続けた形に当たらない）。市区町村の名前は、そのときも末尾を省ける（「群馬高崎」）
  - 「ヶ」と「ケ」は同じとみなす（「市ヶ谷」で「市ケ谷駅」）
  - 「大字」は、語からも名前からも除いて比べ、`query` に「大字」しかなければ空の配列を返す。「字」で始まる名前は「字」を除いて比べ、「字」から書いた語は続けた形として当たる。読みからは、どちらも除かない
  - 合い方の順: 名前と同じもの、名前が語で始まるもの、残り。複数の語では、最もよく合う語で決める。町以外で「市」「県」「駅」などの末尾だけを省いた語と、続けた形で名前の最後まで合う語は、名前と同じものとして扱う。続けた形で名前の途中まで合う語は、名前が語で始まるものとして扱う
  - 同じ合い方の中の順（近くは `near` から 30km 以内）
    1. 近くの都道府県と市区町村
    2. 近くの駅
    3. 近くに都道府県と市区町村がないときは、最も近い都道府県と、最も近い市区町村
    4. 3 のものがあり、近くに駅がないときは、最も近い駅
    5. 近くの町
    6. 遠くの残りの都道府県・市区町村と駅を、種類ごとに近い順に数えて、番号の小さいものから（同じ番号では都道府県・市区町村が先）。番号は遠くのものだけで数え、3 と 4 で出したものも数に入れる
    7. 遠くの町
  - それぞれの中は `near` からの近い順。`near` が `null` なら、すべてを遠くのものとし、近い順のかわりに検索サービスの順にする
  - 語は先頭から 4 つまでを分け、残りは空白を含む 1 つの語として扱う
- `searchArea`: `area` の中の場所を、1 回に最大 20 件。続きがあれば `nextPageToken`。トークンは発行から 5 分以上使える。使えなくなったトークンを渡すと `DirectoryUnavailable`
- `addressNear`: `point` から大圏距離で 1km 以内の、最も近い住所。なければ `null`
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

- `put` / `putFromUrl` は、`ImageFormat` の形式で 10MiB（10×2^20 バイト）以下の画像だけを受け付け、それ以外は `InvalidImage`。`put` の `contentType` が中身の形式と違えば `InvalidImage`。毎回新しい `ImageKey` を返す
- `putFromUrl` でURLから取れなければ `ImageUnavailable`
- `read` は置いた画像のバイト列。ないか消した後なら `null`
- `publicUrl` は、`read` できる画像をだれでも読めるURL
- 置いた時刻は、アダプターが置いたときに自分の時計で記録する（`Clock` を受け取らない）。ユースケースのテストの偽物では、置いた時刻を前提として与える
- `listKeys` は `createdBefore` より前に置いた画像の `ImageKey` を、置いた順に `limit` 件まで（1〜500）。続きがなければ `nextCursor: null`。カーソルは最後に返した項目の並びの位置を持ち、続きはその項目より後ろから返す（間に項目が消えても、残りを飛ばさない）
- `delete` はないキーでも成功する（冪等）
- 書き込みはすぐに `read` と `listKeys` に反映する

### PreviewRenderer

プレビュー画像を描く。

| メソッド | 引数 | 戻り値 |
| --- | --- | --- |
| `render` | `content: PreviewContent`, `photo: Uint8Array \| null` | `Uint8Array` |

- 1200×630 の PNG を返す。店名・カテゴリー・地域名（`address` から都道府県と番地より後ろを除いたもの。導けなければ描かない）・`location` の周りの路地らしい地図・wyndのしるしを描き、`photo` があれば写真も描く
- `photo` は `ImageFormat` の形式を受け付ける。読めないバイト列なら、写真なしで描く
- 同じ引数には同じ画像を返す。何も書かない
- 路地らしい地図の元になる道路のデータを読めなければ、障害として例外を投げる。地図の欠けた画像は返さない

## トランザクション境界

店の書き込み（本人確認を含む）は、`StoreRepository.save` の楽観ロックで原子性を保つ。入力に `version` を持たずに店を読んで書き換えるときと、保存した人の数で登録を見直すときは `UnitOfWork<StoreTx>` を使う。`StoreTx = { stores: StoreRepository; savers: SaverCounter }`。重複した店をまとめるときは `UnitOfWork<StoreMergeTx>` を使う。`StoreMergeTx = StoreTx & { attachments: StoreAttachments }`。店とほかのドメインの集約をあわせて書く書き込みは、呼び出すドメインの `UnitOfWork` の中で `StoreRepository` を使う。

## ユースケース（概要）

[usecases/store.md](../usecases/store.md) が定める。

- 探す: `findStoresNearby`, `searchDestinations`, `getPublicStore`, `renderStorePreview`
- 管理者: `listReviewQueue`, `getStoreForAdmin`, `searchStoresForAdmin`, `addStoreByUrl`, `registerStore`, `rejectStore`, `markStoreReviewed`, `removeStoreLink`, `revokeStoreOwnership`, `mergeStores`
- 管理者と店の人: `editStoreFacts`, `closeStore`, `reopenStore`
- 店の人: `findOwnerStore`, `verifyOwnerStore`, `claimStore`, `withdrawStore`, `restoreStore`, `setStorePhoto`, `unverifyStore`
- ジョブ: `cleanUpImages`

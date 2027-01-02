# Metaのアプリを用意する

wyndは、Metaのアプリを2つのことに使う。

- 店の人の本人確認。店の人が店のInstagramのプロアカウントでログインする（[Instagram API with Unified Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)）
- 店のプロフィールの取得。お店のURLから、店名・紹介文・アイコンを取る（[Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery)）

公開文書で確かめたことは、2027-01-02までにMetaの文書で読んだこと。**実際のアプリでは、まだどれも試していない。** 文書に無く、こちらで見込んでいることは「[見込み](#見込み文書で確かめられなかったこと)」に分けた。画面の名前は変わることがある。

## どこまで用意するか

2つは別々に使い始められる。**プロフィールの取得だけなら、ビジネス認証もアプリレビューも要らない見込み。** 自分が持つアカウントだけで使うアプリは「スタンダードアクセス」で足り、審査は要らない（[概要](https://developers.facebook.com/documentation/instagram-platform/overview)、[App Review](https://developers.facebook.com/documentation/instagram-platform/app-review)）。

| 使うもの | 設定 | 手順 | 審査 |
| --- | --- | --- | --- |
| 店のプロフィールの取得 | `LINK_PROFILE_SOURCE` | 1、3、4 | 要らない見込み。手順3の終わりで確かめる |
| 店の人の本人確認 | `OWNER_IDENTITY_PROVIDER` | 1、2、4、5、6 | ビジネス認証とアプリレビューが要る |

本番は、プロフィールの取得を `instagram`、本人確認を `none` にしている。`none` のあいだ、店の人は本人確認できない。プロフィールの取得も `none` にすると、URLから追加した店は管理者が情報を入れて登録する。

## 用意するもの

- 2段階認証を設定したFacebookのアカウント
- ビジネスポートフォリオ（[Metaビジネススイート](https://business.facebook.com/)で作る）。アプリの持ち主になる
- wyndのInstagramのプロアカウントと、それにつないだFacebookページ。プロフィールの取得に使う。無ければ作り、Instagramの設定でプロアカウントに切り替える

本人確認を使うときは、次も要る。

- 事業者を確かめる書類。ビジネス認証に使う
- プライバシーポリシーのURL（`https://wynd.maku-ja.com/privacy`）。今の本文はプロフィールの取得だけに触れている。[設定に入れる](#4-設定に入れる)ときに、本人確認の分を書き足す
- 正方形のアプリのアイコン

## 1. アプリを作る

1. [アプリの管理画面](https://developers.facebook.com/apps/)で「アプリを作成」を選ぶ
2. ユースケースに「Manage messaging & content on Instagram」を選ぶ（[文書](https://developers.facebook.com/documentation/development/create-an-app/instagram-use-case.md)）
3. アプリの持ち主に、用意したビジネスポートフォリオを選ぶ

本人確認を使うときは、続けて次もする。

1. 「アプリの設定」の「ベーシック」で、アイコン、プライバシーポリシーのURL、カテゴリー、アプリのドメイン `maku-ja.com` を入れる
2. 同じ画面の「アプリID」と「app secret」を控える

控えた値は、[設定に入れる](#4-設定に入れる)の `META_APP_ID` と `META_APP_SECRET` になる。

## 2. 店の人のログインを設定する

足す製品は「Facebook Login for Business」。次の手順の中で加わる。

1. 「Use cases」の「Manage messaging & content on Instagram」で「Customize」を開き、「API setup with Unified login」のタブを選ぶ
2. Step 1の「Create new configuration」で、ログインの設定を作る
3. 「Edit permissions」で、権限を減らす。wyndが使うのは `instagram_basic` だけ（アカウントのIDとユーザー名しか読まない）
4. 「Redirect URL」に、次の1行をそのまま入れる。末尾の `/` を付けない

   ```text
   https://wynd.maku-ja.com/owner/callback
   ```

   戻り先は `APP_URL` に `/owner/callback` を付けたもの。ステージングを使うなら、その `APP_URL` の分も足す

5. 「Use this configuration」「Save」を選び、設定のID（Configuration ID）を控える。`META_LOGIN_CONFIG_ID` になる

> [!WARNING]
> 文書では、この画面で作る設定に `instagram_basic` と `instagram_manage_messages` が**要る**と書いてある。`instagram_manage_messages` が残ると、店の人の同意画面にメッセージの権限が出て、審査ではwyndが使わない権限の用途を問われる。ほかの4つ（コメント、投稿、広告の2つ）は外す。
>
> メッセージの権限を外せないときは、「Facebook Login for Business」の「Configurations」にある「+ Create configuration」で、権限を `instagram_basic` だけ選んだ設定を作り、そのIDを試す。この方法でInstagramのログインが動くかは、文書で確かめられなかった。どちらもだめなら、審査に出す前に開発者に知らせる。

## 3. プロフィールの取得を用意する

1. ビジネスポートフォリオに、wyndのFacebookページとInstagramのプロアカウントを足す
2. [ビジネスの設定](https://business.facebook.com/settings/)の「システムユーザー」で、システムユーザーを1つ作る。「アセットを割り当て」で、上のアプリ（アプリの管理）、ページ、Instagramのアカウントを割り当てる
3. 「トークンを生成」で上のアプリを選び、期限は「なし」、権限は次の5つにする。控えた値が `INSTAGRAM_ACCESS_TOKEN` になる

   | 権限 | 使う所 |
   | --- | --- |
   | `instagram_basic`、`instagram_manage_insights`、`pages_read_engagement` | 店のプロフィールを読む |
   | `ads_read` | 同じ。ページをビジネスポートフォリオから割り当てたときに要る（[文書](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/business_discovery)）。広告は使わない |
   | `pages_show_list` | 次の手順でアカウントのIDを調べる |

4. [グラフAPIエクスプローラ](https://developers.facebook.com/tools/explorer/)にそのトークンを入れ、`me/accounts?fields=instagram_business_account` を開く。`instagram_business_account` の `id` が `INSTAGRAM_USER_ID` になる
5. 同じ画面で次を開く。`<ID>` は手順4の値に替える

   ```text
   <ID>?fields=business_discovery.username(bluebottle){name,biography}
   ```

   `name` が返れば、審査なしで他人の店のプロフィールを読めている。番号10や200のエラーが返ったら、権限か割り当てが足りないか、審査が要る

トークンはパスワードと同じように扱い、チャットやIssueに貼らない。

## 4. 設定に入れる

秘密の値を先に入れ、それから使うように切り替える。順番が逆だと、値がそろうまでデプロイが断られる。

次のコマンドで、表の値を1つずつ入れる。コマンドが値をたずねる。

```bash
pnpm --filter @repo/web exec wrangler secret put INSTAGRAM_USER_ID --config wrangler.production.toml
```

| 設定名 | 入れる値 | 使う所 |
| --- | --- | --- |
| `META_APP_ID` | アプリID | 店の人の本人確認 |
| `META_APP_SECRET` | app secret | 店の人の本人確認 |
| `META_LOGIN_CONFIG_ID` | 手順2のログインの設定のID | 店の人の本人確認 |
| `INSTAGRAM_USER_ID` | wyndのプロアカウントのID | プロフィールの取得 |
| `INSTAGRAM_ACCESS_TOKEN` | システムユーザーのトークン | プロフィールの取得 |

値がそろったら切り替える。片方だけ先に切り替えてもよい。

1. プライバシーポリシー（`apps/web/app/components/privacy/PrivacyPolicy/index.tsx`）に、切り替える連携で取得する情報、使う目的、Metaに送る情報を書き足す
2. ひな形 `apps/web/wrangler.production.toml.tpl` で、使う方の `OWNER_IDENTITY_PROVIDER` か `LINK_PROFILE_SOURCE` を `"instagram"` に変える
3. 同じファイルの `[secrets]` の `required` に、上の表のうち使う方の設定名を足す
4. `apps/web/app/worker/cloudflare/__tests__/deployConfig.test.ts` の、本番で選ぶサービスの期待値を合わせる
5. 書き出してデプロイする

   ```bash
   pnpm cf:render:production
   pnpm deploy:production
   ```

設定の一覧は [runtime_cloudflare.md](./runtime_cloudflare.md) にある。

## 5. 審査の前に試す

アプリが開発モードのあいだは、招いた人だけがログインできる。

1. アプリの「役割」で、試すInstagramのプロアカウントを「Instagramテスター」に招く（50人まで）
2. 招かれた人が、Instagramの設定で招待を受ける
3. `https://wynd.maku-ja.com/owner` を開き、「Instagramでログイン」を選ぶ。ビジネスポートフォリオと、店のアカウント1つを選んで許可する
4. 本人確認が進み、店の管理か登録の画面が開くことを確かめる
5. もう一度ログインし、同意画面でやめる。「Connection canceled」が出ることを確かめる

ログインに失敗すると、Workerのログに `An owner could not sign in with Instagram` の行と、Metaの返したエラーの種類・番号が残る。

## 6. 審査に出す

テスターでない店の人がログインするには、次の3つが要る。

1. ビジネス認証（事業者の書類を出す）
2. アプリレビューで「アドバンストアクセス」を得る。要るのは、ログインの設定に入れた権限の全部と `public_profile`
3. アプリをライブモードに切り替える

アプリレビューに出すもの:

| 出すもの | 中身 |
| --- | --- |
| 権限ごとの説明 | `instagram_basic` は「店のInstagramアカウントの持ち主だと確かめるために、アカウントのIDとユーザー名を読む。投稿とメッセージは読まない」 |
| 権限ごとの画面の録画 | `/owner` からログインし、同意し、店のページに「公式確認済み」と出るまで。ログインの画面から通して撮る |
| 試し方 | 審査する人が同じ操作をできる、1手ずつの手順。wyndはログインなしで `/owner` を開ける |
| アプリの情報 | アイコン、プライバシーポリシーのURL、カテゴリー |

審査を通った後も、Metaの定期的な見直し（Ongoing Review）がある。

## 知っておくこと

- 店の人はFacebookページが無くてもログインできる。Instagramの個人アカウントは使えず、ログインの途中ではプロアカウントに切り替えられない
- ログインで選べるのは、ビジネスポートフォリオに入ったInstagramアカウント。店の人は、ポートフォリオを持っているか、作る必要がある
- 店の人が一度に2つ以上のアカウントを許可すると、どの店か決められないので、wyndは本人確認しない。1つだけ選び直してもらう。前に許可した分が残って1つに減らせないときは、店の人がビジネスの設定の「統合」の「接続済みアプリ」からwyndを外してやり直す
- 店の人から受け取ったトークンは、アカウントを確かめた後に捨てる。どこにも残さない

## 見込み（文書で確かめられなかったこと）

- 権限を `instagram_basic` だけにしたログインの設定が作れて、Instagramのログインが動くこと
- 文書が前提に挙げる、Webhookの受け口が無くても設定を保存できること。wyndは受け口を持たない
- 個人アカウントの人がどこで断られるか。文書に専用のエラーは無い。Metaの画面で止まれば、wyndには「やめた」として戻る
- 期限の切れた認可コードへの返事が、`OAuthException` の番号100であること。ほかの番号なら、wyndは「Instagramにつながらない」と示す
- 店の人のアカウントの `id` が、ログインのたびに同じであること。違えば、同じ人が「別のアカウント」とみなされる。手順5で同じアカウントから2回ログインして確かめる
- プロフィールの取得に、アプリレビューが要らないこと。文書は「自分が持つアカウントだけで使うアプリ」に審査は要らないとするが、読む相手が他人の店のときのことは書いていない。手順3の5で確かめる
- プロフィールの取得を1時間に何回まで呼べるか。ほかのInstagramのAPIと違い、グラフAPI全体の制限（Platform Rate Limits）がかかるが、回数は公開されていない。超えると、その店はプロアカウントかどうか分からないまま確認待ちになる。同じ範囲をもう一度調査すると、判定し直す
- 手順1・3・5の、「ベーシック」「役割」「システムユーザー」などの画面の名前と場所。英語の管理画面を引用した所（Use cases、Customize、Edit permissionsなど）は文書のとおり
- システムユーザーのトークンに期限を付けないで作れること。期限を付けたら、切れる前に作り直す

## 参照先

- [Instagram Platformの概要](https://developers.facebook.com/documentation/instagram-platform/overview)
- [Instagramのアプリを作る](https://developers.facebook.com/documentation/instagram-platform/create-an-instagram-app)
- [Unified Loginの始め方](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)
- [Facebook Login for Business](https://developers.facebook.com/documentation/facebook-login/facebook-login-for-business)
- [ログインの流れを自分で作る](https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow)
- [Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery)

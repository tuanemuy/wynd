# 依頼範囲

元の指示: 「spec/ の設計を、実装から動作検証まで完了させてください。」。実行環境についてのユーザーの回答は「Cloudflare D1 だけ残す」。

## 対象

- `spec/` の全範囲: scenario 6 カテゴリー、画面 10、ドメイン 5、ユースケース、`spec/testcases/` の 631 行、`spec/design/index.md` の画面の見た目
- `spec/handoff.md` の申し送りは、効く箇所のフェーズで決める。「残る反例」は無く、全範囲を Implementation Ready として扱う
- 優先: 主要シナリオ（周辺で探す → 店のページ → 保存）を先に端から端まで動かす

## 対象外

- 本番環境へのデプロイ、本番のアカウント・ドメイン・データの用意、アプリ審査の申請
- 本番に入れる場所データの選定と取り込み（回答待ちの O1）

## 制約

- 実行環境は Cloudflare Workers + D1。D1 以外の DB と Durable Objects は使わない
- プロジェクトの規約は AGENTS.md と docs/。`spec/` と食い違う箇所は `spec/` に合わせて直す（design.md D3）
- 認証情報は無い。資格情報をリポジトリに置かない
- `spec/` は Manager だけが変える。Figma のファイルは変えない

## 確かめる環境

- `pnpm lint`・`format:check`・`typecheck`・`test:unit`・`test:integration`（Miniflare の D1）・`build`・`test:e2e`
- ブラウザは `/opt/pw-browsers/chromium`。`playwright install` は実行しない
- 画面幅: 375・390（フレーム幅。高さ 851）・768・1280。デスクトップとモバイルの構造の切り替えは無い（design.md D23）

## 外部依存と検証段階

ユーザーの回答が無いものは契約検証で進める。

| 依存 | ポート | 段階 |
| --- | --- | --- |
| 場所の検索と住所の位置 | PlaceDirectory | 契約検証 |
| 店のプロフィール（Instagram Business Discovery） | LinkProfileSource | 契約検証 |
| 店の人のログイン（Instagram） | OwnerIdentityProvider | 契約検証 |
| メール送信（Cloudflare Email Service） | Mailer | 契約検証 |
| 画像の保存（R2） | ImageStorage | ローカルの R2（Miniflare）で検証。本番の R2 は契約検証 |
| 地図のタイル | 画面とプレビュー | 手元の小さなデータで検証。本番の範囲のデータは契約検証 |

契約検証: 代替アダプターでシナリオを通し、本物のアダプターには同じ適合テストと、資格情報があるときだけ動く契約テストを置く。

## 仮定

- R2 は「Cloudflare D1 だけ残す」に反しない。D1 は実行環境と DB の選択で、10 MiB の写真は D1 の 1 行（2 MB）に入らない
- 390 以外の幅と、ホバー・アクティブの見た目は Figma に無いので design.md D23・D24 で補う
- 文言は Figma のとおり（「訪問」は画面で「チェックイン」「Check-ins」）。載せる情報と操作は `spec/pages/` に従う

## 未決事項（ユーザーの入力が要る）

| # | 内容 | 効く範囲 |
| --- | --- | --- |
| O1 | 場所のデータ元（公開データか有償 API） | 実接続 |
| O2 | Workers 有料プランと R2 の利用 | 実接続 |
| O3 | 公開ドメインと送信元アドレス | 実接続 |
| O4 | Meta アプリの名義と、wynd のプロアカウント | 実接続 |
| O5 | クラウド環境で許可するホスト（`www.figma.com`、実接続のホスト） | 見た目の素材、実接続 |
| O6 | Figma の詳細な値を読む手引きの読み取りの許可 | 見た目の項目の受け入れ |

# Verifier への共通の決まり

最初に読む: `.spec-implement/` の definition-of-done.md（完了の定義）・brief.md・design.md、quality.md・screen-appearance.md（委譲文のパス）、AGENTS.md。`phases/` は読まない。

- 目的は、検証対象が完了の定義に反する箇所を探すこと。成立の認定はせず、反例の一覧だけを返す
- 反例には効く項目 ID と、破る条件（基準なら性質）を添える。形を取らない指摘は、完了の定義の外として理由を添えて分ける。どちらにも重さ（high・mid・low）を付ける
- 振る舞いの基準はテストケースの行。ID ごとに、名前に ID を含むテストがあること、行の前提・操作・期待結果を写していること、通ることを確かめ、満たさない ID を反例にする
- 画面の見た目は、自分で画面を描画して測り、正本の値と照らす。取得済みの Figma の応答は `figma/`（等倍 PNG は `figma/png/{nodeId}.png`）。足りない値は、`skill://figma/figma-use/SKILL.md` を読んでから `use_figma` の読むだけのスクリプトで取り、`figma/` に保存する（1 分に 5 回、1 フェーズ 15 回まで）
- 主要シナリオと、利用者に見える振る舞い（エラー表示・バリデーション・空・権限なし・二重送信・再読み込み後）をブラウザで観測し、期待と実際を記録する。対象の幅は brief.md
- 観測と見た目の照合は `observations/{フェーズ}.md`（画像は同名のディレクトリ。要るものだけ）、反例・未観測事項・完了の定義の外の指摘は `reviews/{フェーズ}.md` に、/home/claude/wynd の側に書く
- 実装コード・`spec/`・全体の管理ファイルを変えず、コミットもしない。変異などを試すときは作業用の複製で行う
- スキル spec・spec-revise・spec-prototype・goal-implement を呼ばない。`playwright install` を実行しない。ブラウザは playwright.config.ts が読む環境変数で /opt/pw-browsers/chromium を渡し、--trace off。並列数は 1。ユーザーに連絡しない
- 観測した振る舞いの反例には、再現手順と期待・実際の結果を付ける。受け入れ済み項目への影響は、その完了条件に影響するかを根拠付きで書く
- 最後の返信は 40 行以内

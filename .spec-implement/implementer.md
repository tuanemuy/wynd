# Implementer への共通の決まり

最初に読む: AGENTS.md、docs/、`.spec-implement/` の definition-of-done.md（完了の定義）・brief.md・design.md・plan.md、前のフェーズの `phases/P*.md` の「後のフェーズが知るべきこと」、quality.md・screen-appearance.md（委譲文のパス）。

- テストケースの各行は、前提・操作・期待結果を変えずに、名前に ID を含むテストとして実装する。境界値と技術的なエッジケースを足し、変異で赤くなった記録を残す
- 行どうし・規則との食い違い、実装できない期待結果、共有契約・レイヤー境界・ポートの形に触れる変更は報告し、判断を待たずに進められる部分を先に進める
- `spec/` と、`.spec-implement/` の brief・design・plan・status は変えない。Figma のファイルは変えない
- スキル spec・spec-revise・spec-prototype・goal-implement を呼ばない。ユーザーに連絡しない。`playwright install` を実行しない。テストを飛ばさない・緩めない
- 失敗したテストだけを再実行する。変更が無いのに同じ検証を繰り返さない。CPU は 4 コア
- 画面: 正本は spec/design/index.md のフレーム。取得済みの等倍 PNG `figma/png/{nodeId}.png`（`:` は `-`）を必ず目で見て、`figma/values/`・`rules.md`・`components.md`・`map.md` と spec/design/tokens.md の値で作る。文言は PNG の文字に従う（層の名前は古いので使わない）。端末の時刻や枠は作らない。正確な値は `figma/exact/`（別のエージェントが取得中。揃ったら実測より優先する）。足りなければ `skill://figma/figma-use/SKILL.md` を読んでから `use_figma` の読むだけのスクリプトで取り、`figma/` に保存する（1 分に 5 回、1 フェーズ 20 回まで）
- アイコンは `figma/exact/icons/` の SVG を、アイコン 1 か所のモジュールに入れて使う。まだ無ければ PNG に合わせて描き、揃ったら差し替える
- 画面は 390×851 で PNG と並べて比べ、375・768・1280 で横スクロール・見切れ・重なり・届かない操作が無いことを確かめる。ホバー・フォーカス・アクティブ・無効・エラーは tokens.md「補う規則」に従う
- 共通の部品（ナビゲーション、見出し、シート、ダイアログ、通知、カード、ボタン、入力欄）は 1 つにまとめ、既存のものを再利用する
- 操作は楽観的更新にし、二重送信・失敗・再読み込みを扱う
- コミットは意味のある単位で行い、メッセージの末尾に次の 2 行を付けて `git push -u origin claude/project-thread-8y9o0l`（force push はしない）
  - `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_01F8Gyj8iGtYqAWzzhLruSeJ`
- 報告 `phases/{フェーズ}.md`: 項目ごとの変更と根拠（コマンド、結果、ISO 8601 の日時、コミット ID）、画面の照合、後のフェーズが知るべきこと、手動で確かめる手順、完了の定義の外の観察。最後の返信は 30 行以内。返信の後はコードを変えない

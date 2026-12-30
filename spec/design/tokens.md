# デザイントークン

wynd のフレームで使われている値。「変数」は `get_variable_defs` が返したもの、「スタイル」はテキストスタイル、「実測」は PNG の画素か座標から求めたもの。下の表に「Figma の値」とあるものは、ノードから読んだ値。

## 色

| トークン | 値 | 出所 |
| --- | --- | --- |
| --color-ink | #0A0909 | 変数 source-ink |
| --color-surface | #FFFFFF | 変数 source-surface |
| --color-canvas | #EFEDEC | 変数 source-canvas |
| --color-pale | #F6F5F3 | 変数 source-pale |
| --color-dock | #302F31 | 変数 source-dock |
| --color-dock-idle | #A9A7A8 | 変数 source-dockidle |
| --color-muted | #655F5B | 変数 source-muted |
| --color-line | #D5D2D0 | 変数 source-line |
| --color-new | #F99F25 | 変数 source-new |
| --color-done | #30DC42 | 変数 source-done |
| --color-urgent | #E01D22 | 変数 source-urgent |
| --color-selected | #20201F | 実測。同じ値の変数が無い。選択ピンと、表示の切り替えの選択側 |
| --color-location | #4E7782 | Figma の値。現在地の点 |
| --color-location-area | #A7C1C5 | Figma の値。現在地の周りの円（不透明度 .41） |
| --color-scrim | rgba(10, 9, 9, .30) | Figma の値。ink の 30% |

#000000 で描かれた文字は `--color-ink` に寄せる。

## 文字

| トークン | サイズ / 行の高さ | ウェイト（英 / 日） | 字間（英 / 日） | 出所 |
| --- | --- | --- | --- | --- |
| --text-headline | 24.528 / 31.887 | 600 / 500 | -0.03em / 0 | スタイル headline |
| --text-card | 20.604 / 25.755 | – / 500 | – / 0 | スタイル 日本語 / card |
| --text-section | 19.623 / 26.981 | 500 / 500 | -0.02em / 0 | スタイル section |
| --text-body-strong | 14.717 / 20.849 | 600 / 500 | -0.02em / 0 | スタイル bodyStrong |
| --text-body | 14.472 / 20.849 | – / 500 | – / 0 | スタイル 日本語 / body |
| --text-meta | 13.368 / 18.396 | – / 400 | – / 0 | スタイル 日本語 / meta |
| --text-control | 12.877 / 18.396 | 500 / 500 | -0.02em / 0 | スタイル control |
| --text-caption | 11.774 / 17.170 | – / 500 | – / 0 | スタイル 日本語 / caption |
| --text-pin | 13 / 20.849 | 600 / 500 | -0.02em / 0 | Figma の値。地図のピン |
| --text-distance | 12 / 18.396 | – / 500 | – / 0 | Figma の値。店までの距離 |
| --text-area | 11 / 17.170 | – / 500 | – / 0 | Figma の値。検索欄の下の地名 |
| --text-scale | 10 / 17.170 | 500 / – | -0.02em / – | Figma の値。地図の縮尺 |

- --font-latin: Manrope（400 は使わない。500・600）
- --font-ja: Noto Sans JP（400・500）
- 英語だけの見出しは Manrope、日本語を含む文は Noto Sans JP。ウェイトと字間も書体で変わる
- time（15.943）は端末の時刻だけなのでトークンにしない。display は wynd の画面で確認できなかった

## 余白

| トークン | 値 | 出所 |
| --- | --- | --- |
| --space-4・8・12・16・20・24 | 4・8・12・16・20・24 | 変数 |

変数に無い値（実測、結び付きは未確認）: 6（写真の並びと記録の行の gap）、14（戻るボタンの左）、15（入力シートの左右）、14.717（入力欄の内側）。画面の左右は 20。

## 角丸

| トークン | 値 | 出所 |
| --- | --- | --- |
| --radius-8・12・16・20・999 | 8・12・16・20・999 | 変数 |
| --radius-control | 14.717 | Figma の値。ボタン・一覧の行・入力中の検索欄 |
| --radius-field | 13.491 | Figma の値。入力欄 |
| --radius-mark | 8.585 | Figma の値。カードのしおりの台 |
| --radius-card | 18.396 | Figma の値。大きい店のカード |
| --radius-sheet | 20 | Figma の値。シートの上の角。カテゴリーのシートだけ 28（--radius-sheet-large） |

カード・シートの上の角・ダイアログ・トースト・一覧の行は 20、骨組みの写真は 8。端末の枠の約 36 は実装しない。

## 影

| トークン | 値 | 出所 |
| --- | --- | --- |
| --shadow-raised | 0 4px 14px rgba(46, 41, 33, .12) | Figma の値。検索・絞り込み・表示の切り替え・現在地のボタン |
| --shadow-card | 0 4px 15px rgba(33, 31, 26, .12) | Figma の値。店のカード |
| --shadow-pin | 0 3px 7px rgba(33, 29, 26, .14) | Figma の値。地図のピン |

## 線

| トークン | 値 | 出所 |
| --- | --- | --- |
| --border-hairline | 1px | 実測。区切り線・保存とチェックインの枠・検索欄のエラー |
| --border-field | 1.5px | Figma の値。フォーカス（dock）・入力欄のエラー（urgent）・未選択の枠（muted） |

## 大きさ

操作の当たり 44、主ボタン 52.736、入力欄の枠 51.509、チップ 36.8、ナビゲーション 260×58.868、行のアイコンの台 38 か 42、アイコン 16・20・22・23.915。

## 補う規則

- 390 以外の幅でも構造を変えない。地図は全幅、文・一覧・シートは最大 480px の列で中央に置く。ナビゲーションは下部中央
- ホバーは下地を 1 段濃くする（surface → pale → canvas）。アクティブは不透明度を下げる。フォーカスは `--color-dock` の輪。無効の文字は `--color-dock-idle`
- 端数の値は丸めない
- ダークモードは持たない

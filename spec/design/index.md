# デザイン

画面の見た目は、Figma の [06 · wynd](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2039-3819) が定める。振る舞いと状態は [ページ構成](../pages/index.md) が定める。

リンクの番号は、Figma のフレーム名の先頭の番号。1 つの状態に複数の番号があるときは、同じ状態の中の表示や操作の違いを表す。

## 共通

| 内容 | Figma |
| --- | --- |
| 番号から画面を探す | [画面索引](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2090-12079) |
| ナビゲーション・検索・追加シート・行のアイコン | [共通パーツ](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2041-181) |
| 保存した店のカード・訪問の記録・表示の切り替え | [保存と履歴の部品](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2094-12087) |
| カテゴリーのシート | [カテゴリー](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2176-21038) |
| 見出しの決め方と、画面ごとの見出し | [見出しと階層](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2157-19512) |

色の変数は `Source / Roles`、余白と角丸の変数は `Source / Geometry` のコレクションにある。実装で使う値の一覧と、Figma に無い幅・状態の補い方は [トークン](./tokens.md) が定める。

## 写真のない店

店の写真は、本人確認した店の人が選んだ写真だけを出す。本人確認していない店と、写真を選んでいない店は、写真のない形で出す。Figma の [写真のない店](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21473) が、写真のない店の見た目を定める。同じ状態のフレームが写真のある店を描いていても、写真のない店はこの節に従う。

本人確認していない店は、アイコンにもカテゴリーのアイコンを出す。外部のプロフィールから取ったアイコンは、本人確認した店にだけ出す。管理者の画面では、確認のために取ったアイコンを出してよい。

| 画面 | 写真なし | 写真あり・なし混在 |
| --- | --- | --- |
| 周辺（一覧） | [A1](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21474) | [B1](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21826) |
| 周辺（地図） | [A2](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21529) | [B2](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21881) |
| 保存（一覧） | [A3](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21594) | [B3](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21946) |
| 保存（地図） | [A4](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21638) | [B4](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21990) |
| 訪問履歴 | [A5](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21690) | [B5](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-22042) |
| 店のページ | [A6](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-21708) | [B6](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-22060) |

| 共有 | フレーム |
| --- | --- |
| 共有のシート | [C1](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-22178) |
| 店の管理の写真の追加 | [C2](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2359-22240) |
| プレビュー画像（1200×630） | [共有画像](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2361-23734) |

## 周辺

検索欄は 1 行で、検索していないときは「地名・駅名・店名で検索」、検索したときは選んだ候補の名前とクリアのボタンだけを出す。Figma のフレームは 2 行で描いているので、検索欄はこの節に従う。

地名と駅の候補の 2 行目は、種類の後に、それがある都道府県と市区町村を「駅 · 東京都府中市」のように添える。都道府県は種類だけ。

| 状態 | フレーム |
| --- | --- |
| 現在地を取得中 | [42](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3053) |
| 読み込み中 | [44](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3364) |
| 店あり | [01](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2039-3821)、[02](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2039-3822)、[05](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2045-769)、[06](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2045-773)、[54](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-4751)、[56](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-5042) |
| 店なし | [45](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3428)、[53](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-4590) |
| 店が多い | [46](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3490) |
| 場所が決まっていない | [43](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3210) |
| 読み込みの失敗 | [47](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3576) |
| 検索中 | [04](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2045-765)、[49](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3843)、[55](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-4849) |
| 地名を探せない | [48](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-3638) |
| 保存できない | [50](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-4040) |
| 保存の失敗 | [51](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-4234) |

## 保存

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [13](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1760) |
| 保存あり | [11](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1463)、[11A](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2119-14622)、[12](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1568)、[12A](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2119-14534)、[12B](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2119-14556)、[12D](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2119-14600)、[20](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2402)、[21](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2530)、[22](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2618)、[24](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2763)、[164](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15933)、[165](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-16032)、[166](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-16126)、[167](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-16216)、[168](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-16278) |
| 空 | [12C](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2119-14578)、[14](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1819)、[23](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2701) |
| 読み込みの失敗 | [15](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1877) |
| メモの入力 | [16](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-1935) |
| メモの誤り | [17](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2057) |
| 外す確かめ | [18](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2180) |
| 記録できない | [19](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2294)、[25](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2851) |

## 訪問履歴

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [27](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3038) |
| 訪問あり | [26](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-2954) |
| 空 | [28](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3088) |
| 消す確かめ | [29](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3136) |
| 消せない | [30](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3229) |
| 読み込みの失敗 | [31](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3316) |

## 店のページ

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [64](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5486) |
| 掲載中 | [03](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2039-3823)、[61](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5150)、[62](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5262)、[71](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6138)、[76](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6829)、[77](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6944)、[78](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-7075)、[79](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-7190) |
| 閉店 | [63](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5374) |
| 見られない | [65](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5539) |
| まとめた先へ移る | [66](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5590) |
| メモの入力 | [67](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5643) |
| メモの誤り | [68](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5772) |
| 報告の入力 | [72](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6291)、[74](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6572) |
| 報告の誤り | [73](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6431) |
| 外す確かめ | [69](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-5902) |
| 記録できない | [70](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6023)、[80](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-7305) |
| 報告できない | [75](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2085-6714) |

## URLで保存

| 状態 | フレーム |
| --- | --- |
| 入力 | [07](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2052-719)、[08](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2059-902)、[59](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-5598)、[60](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-5778) |
| 保存中 | [10](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2059-1032) |
| 入力の誤り | [09](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2059-963) |
| 保存できない | [57](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-5229) |
| 保存の失敗 | [58](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2084-5415) |

## アカウント

| 状態 | フレーム |
| --- | --- |
| ログインしていない | [32](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3365) |
| リンクを送った | [33](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3441)、[40](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3932) |
| 入力の誤り | [34](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3508) |
| ログイン中 | [35](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3585)、[41](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3999) |
| 使えないリンク | [36](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3647) |
| 送れない | [37](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3723) |
| すでにログイン中 | [38](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3799) |
| リンクの誤り | [39](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2083-3864) |

## 店の管理

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [82](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6743) |
| ログインしていない | [81](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6596) |
| 本人確認できる | [83](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6780) |
| 確認できない | [91](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7617)、[92](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7664)、[93](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7711)、[95](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7807) |
| Instagramにつながらない | [94](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7760) |
| 未登録 | [84](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6831) |
| 掲載中 | [86](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6936)、[104](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8942)、[154](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-14511)、[157](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15100)、[158](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15243) |
| 閉店 | [87](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7113)、[155](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-14709) |
| 掲載をやめた | [88](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7290)、[156](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-14907) |
| 情報の入力 | [85](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-6882)、[89](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7464)、[90](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7518) |
| 確かめ | [96](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-7859)、[97](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8045)、[98](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8231) |
| 入力の誤り | [101](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8777)、[102](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8832) |
| 写真が使えない | [105](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-9081) |
| 位置を探せない | [103](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8887) |
| 競合 | [99](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8417) |
| 本人確認が外れていた | [100](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2086-8597) |

## 確認の一覧

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [107](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8663) |
| 項目あり | [106](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8569)、[109](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8735)、[112](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8854)、[114](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9071)、[115](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9181) |
| 空 | [108](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8699) |
| 探した店なし | [110](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8790) |
| 権限なし | [111](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8823) |
| 入力の誤り | [113](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-8962) |

## 店の確認

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [129](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10174) |
| 表示 | [124](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-9767)、[125](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-9856)、[126](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-9937)、[127](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10005)、[128](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10085)、[143](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11169)、[153](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11808)、[159](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15440)、[160](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15550)、[163](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15848) |
| 情報の入力 | [130](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10207)、[131](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10261)、[132](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10315) |
| 確かめ | [137](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10589)、[138](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10679)、[139](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10777)、[140](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10875)、[141](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10973)、[142](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11071)、[144](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11219) |
| 入力の誤り | [133](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10369)、[134](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10424)、[135](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10479) |
| 位置を探せない | [136](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-10534) |
| 操作できない | [149](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11490)、[150](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11582)、[151](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11663)、[152](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11716)、[161](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15675)、[162](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2089-15767) |
| まとめた先へ移る | [146](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11331) |
| 競合 | [147](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11367) |
| まとめる先がない | [145](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11278) |
| 権限なし | [148](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2088-11459) |

## 自動調査

| 状態 | フレーム |
| --- | --- |
| 読み込み中 | [117](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9388) |
| 表示 | [116](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9240)、[118](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9421)、[119](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9584)、[123](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-10104) |
| 始められない | [120](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9745) |
| 止められない | [121](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-9909) |
| 権限なし | [122](https://www.figma.com/design/u6UZzroRFBUdgUEZtVThJF?node-id=2087-10073) |

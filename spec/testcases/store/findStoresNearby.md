# findStoresNearby

[usecases/store.md#findStoresNearby](../../usecases/store.md#findstoresnearby)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-findStoresNearby-01 | 範囲 `bounds`（south 35.70, west 139.76, north 35.72, east 139.78）、中心 (35.71, 139.77)。範囲の中に掲載中の店 A（中心から 300m）と B（中心から 100m）、範囲の外に掲載中の店 C | `findStoresNearby(bounds, center, categories: null)` | B、A の順の店の要約の列。C は含まない。ほかに店はない |
| TC-store-findStoresNearby-02 | 範囲の中に、掲載中の店 A、閉店の店 B、確認待ちの店 C、登録しないの店 D、掲載をやめた店 E | `findStoresNearby(bounds, center, categories: null)` | A だけを返す（店の状態の「周辺」） |
| TC-store-findStoresNearby-03 | 範囲の中に、掲載中の店 A（`cafe`）、B（`food`）、C（`bar`） | `findStoresNearby(bounds, center, categories: ["cafe", "bar"])` | A と C だけを返す |
| TC-store-findStoresNearby-04 | 範囲の中に、`profile.iconKey` が K の掲載中の店 A と、`profile` が `null` の掲載中の店 B | `findStoresNearby(bounds, center, categories: null)` | A の要約のアイコンのURLは `ImageStorage.publicUrl(K)` の値。B の要約はアイコンのURLを持たない |
| TC-store-findStoresNearby-05 | 範囲の中に掲載中の店がない（範囲の外には掲載中の店がある） | `findStoresNearby(bounds, center, categories: null)` | 空の列 |
| TC-store-findStoresNearby-06 | 範囲の中に掲載中の店が 301 件。中心からいちばん遠い店は F | `findStoresNearby(bounds, center, categories: null)` | 中心に近い順の 300 件の店の要約の列（F は含まない）。ほかにも店がある |

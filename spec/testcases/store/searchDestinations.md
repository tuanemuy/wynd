# searchDestinations

[usecases/store.md#searchDestinations](../../usecases/store.md#searchdestinations)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-searchDestinations-01 | `PlaceDirectory.searchLocations("谷中")` が地名「谷中」（`area`）と駅「千駄木駅」（`station`）を返す。店名「谷中珈琲」の掲載中の店 S | `searchDestinations(query: "谷中")` | 地名・駅の候補の列は「谷中」「千駄木駅」。店の候補の列は S |
| TC-store-searchDestinations-02 | 店名に「谷中」を含む、閉店の店 A、確認待ちの店 B、掲載中の店 C | `searchDestinations(query: "谷中")` | 店の候補の列は C だけ |
| TC-store-searchDestinations-03 | 「zzzz」に合う地名・駅も店もない | `searchDestinations(query: "zzzz")` | 地名・駅の候補の列も店の候補の列も空 |
| TC-store-searchDestinations-04 | `PlaceDirectory.searchLocations` は `DirectoryUnavailable` を返す。店名「谷中珈琲」の掲載中の店 S | `searchDestinations(query: "谷中")` | 地名・駅の候補は `LocationsUnavailable`。店の候補の列は S |

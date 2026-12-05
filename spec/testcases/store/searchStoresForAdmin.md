# searchStoresForAdmin

[usecases/store.md#searchStoresForAdmin](../../usecases/store.md#searchstoresforadmin)

| ID | 前提条件 | 操作 | 期待結果 |
|---|---|---|---|
| TC-store-searchStoresForAdmin-01 | 店名に「珈琲」を含む、確認待ちの店 A（「谷中珈琲」）、登録しないの店 B（「港珈琲」）、掲載をやめた店 C（「珈琲や」）、掲載中の店 D（「根津珈琲」）。店 M を D にまとめた | `searchStoresForAdmin(admin, query: "珈琲")` | A、B、C、D を店名の順で返す。各店は ID・状態・店名・リンクを持つ。M は含まない |
| TC-store-searchStoresForAdmin-02 | 店名のない住所待ちの店 A（リンク `instagram:minato_coffee`） | `searchStoresForAdmin(admin, query: "minato")` | A を返す。店名を持たない |
| TC-store-searchStoresForAdmin-03 | 店名にもリンクの `key` にも「zzzz」を含む店がない | `searchStoresForAdmin(admin, query: "zzzz")` | 空の列 |

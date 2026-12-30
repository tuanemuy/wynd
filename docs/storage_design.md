# Storage design

How wynd stores data on D1, and what D1 does not do for you. The app keeps its data in one D1 database; do not split it. See [`runtime_cloudflare.md`](./runtime_cloudflare.md) for how to operate it.

## Tables

`packages/core/src/adapters/d1/schema.ts` is the source.

- **An aggregate is one row.** One statement then reads all of it, and there is one thing to validate at commit. Lists inside it are JSON in the row. The columns a form of the aggregate does not have are `null`.
- **A side table exists only for uniqueness or for a search.** `store_links` makes a link belong to one store. The repository of the aggregate writes it in the same scope.
- **Foreign keys do not cascade.** A scope would not see the rows a cascade deletes. The caller deletes them.
- **What a row holds is checked when it is read.** A row that breaks the rules of the domain, or that the app would not have written in that form, is a `SystemError` with `DATA_INTEGRITY_ERROR` (`repositories/rehydrate.ts`). Rules over several rows are not part of it, except those the schema enforces.

## The unit of work on D1

D1 has no interactive transaction, only an atomic `batch`. `packages/core/src/adapters/d1/scope.ts` builds a serializable scope on that:

1. Writes stay in memory. A query sees them through CTEs that shadow the written tables, and a lookup by primary key takes them directly.
2. Queries, with the rows they returned, and writes go into a log, in order. A query has the place where it was sent, whenever its answer arrives.
3. The commit replays the log in one `batch`. It repeats each query on the tables, which by then have the writes that came before it, and compares the rows. A row that differs makes a statement insert `NULL` into `_uow_guard`, which rolls the whole batch back. Lookups are compared first, all in one statement.
4. A scope that failed the comparison runs again from the start.

A scope that threw is replayed in the same way and then rolled back, because an error drawn from reads that did not belong together is not a result. The writes after its last query are left out, and one that breaks a constraint only ends the replay, so that they don't hide the error. When D1 itself fails, the `SystemError` has both errors in the `AggregateError` of its `cause`.

The log holds each write and each result once, so a scope needs memory in proportion to the data it touches. Moving 2,000 saves with five visits and a memo of 100 characters each takes about 36 MB of heap, of the 128 MB of a Worker.

So a decision is protected together with everything it rested on: another row, a count, the absence of a record. There is no need for a conditional write or a version check against other scopes.

What this asks of a repository:

- **Find a row by its primary key with `scope.lookup`.** Lookups made at once are one query, and they cost nothing for the earlier writes of the scope. Every `scope.read` is a round trip and sends those writes along, so don't call it once per item of a list.
- **Read only the columns the method needs.** A read that returns the same rows does not contend, whatever else changed. An existence check looks up no column at all.
- **End the `ORDER BY` with a unique column** when the order matters. The comparison goes by position, and ties may come back in another order. Without `ORDER BY` the rows are compared as a set.
- **Write with `scope.put` and `scope.remove`** only, by primary key. `put` replaces the row, so check first when the row must be new. A unique value has to be free when it is written: release it in an earlier call or in the same one.
- **Wrap a method that reads and then writes in `scope.inTurn`.** The commit can't tell when two calls of one scope decided on the same state. The name covers what the decision rests on: one save, or all users because their emails are unique. Works with other names overlap, and their lookups stay one query.
- **Refer to tables through Drizzle**, also inside `sql`. A scope finds the tables to shadow by their quoted names.

## D1 limits

| Limit | Value | What to do |
| --- | --- | --- |
| Bound parameters per statement | 100 | Pass a list as one `json_each(?)` value. A scope does so for its own writes. |
| Size of a value or a row | 2 MB | A scope splits its JSON. Keep an aggregate far below it: images go to object storage, and the row holds their keys. |
| Queries per Worker invocation | 10,000 by default (Workers Paid), 1,000 (Free) | A `batch` counts as one. A list is one query, not one per item. A job works in portions. |
| Size of one database | 10 GB (Workers Paid), 500 MB (Free) | |

The current values are in [Cloudflare's D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

Miniflare does not enforce all of them, so a passing test does not show that a statement stays within the limits.

# Storage design

What D1 does not do for you. The app keeps its data in one D1 database; do not split it. See [`runtime_cloudflare.md`](./runtime_cloudflare.md) for how to operate it.

## D1 limits

### "Read, decide, write" is not one transaction

D1 has no interactive transaction. A unit of work's reads run at once, and its writes go out afterwards in one `db.batch()`. That commit protects:

- **optimistic concurrency (OCC) on the aggregates it writes** — a version that moved aborts the whole batch with a `ConflictError`;
- **unique constraints**.

Nothing else a decision rested on is protected: another row you only read, a count, the absence of a record. Any of them can change between the read and the commit. For each such rule, design its own conditional write — put the condition in the statement that writes, and abort the batch when it does not hold, as `_occ_guard` does for versions.

### Hard limits

| Limit                          | Value                           | What to do                                                                                        |
| ------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------- |
| Bound parameters per statement | 100                             | When the count follows the data, split the statement or pass the list as one `json_each(?)` value. The outbox repository does both. |
| Queries per Worker invocation  | 10,000 by default (Workers Paid), 1,000 (Free) | A `db.batch()` counts as one. The queue consumer spends 2 per event on top of your handler's own, so keep `max_batch_size` × (2 + the handler's queries) within the limit; lower `max_batch_size` if it does not fit. |
| Size of one database           | 10 GB (Workers Paid), 500 MB (Free) | Keep large files and long bodies in R2 and store their keys in D1. There is no R2 port yet.   |

The current values are in [Cloudflare's D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

## Moving to PostgreSQL

It is not an adapter swap alone. Besides rewriting the adapter and the schema, the concurrency control has to be reviewed: SQLite runs one writer at a time, PostgreSQL runs writers side by side, so whatever leans on the former (claiming outbox rows, conditional writes) needs its locks or isolation level chosen again.

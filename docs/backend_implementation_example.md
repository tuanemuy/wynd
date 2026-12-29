# Backend Implementation Guide

How to write the code in `packages/core`. For the principles, see `AGENTS.md`; for the tables and the unit of work on D1, [`storage_design.md`](./storage_design.md). The code of the Bookmark domain and its repository is the reference for the patterns below. `saveStore` is the reference for a usecase that writes, `getPublicStore` for one that reads.

## File layout

```
packages/core/src/
├── domain/
│   ├── shared/                    ids, Instant, OneLineText, geo, actors, common errors
│   │   └── ports/                 Clock, IdGenerator, UnitOfWork, and the ports between domains
│   └── ${domain}/
│       ├── valueObject.ts
│       ├── entity.ts
│       ├── transaction.ts         ${Domain}Tx: the repositories a scope of this domain holds
│       ├── ${service}.ts
│       └── ports/${entity}Repository.ts
├── application/
│   ├── di/types.ts                Container, Repositories, UnitsOfWork, AppConfig
│   ├── di/serverCloudflare.ts     createContainer(env)
│   ├── di/containerStore.ts       getContainer()
│   ├── ports/logger.ts
│   ├── errors.ts                  UnauthorizedError, ForbiddenError, SystemError
│   ├── types.ts                   ServiceArgs<T>
│   ├── runUnitOfWork.ts           opens the scope of a usecase
│   └── ${domain}/${usecase}.ts
├── adapters/
│   ├── system/                    SystemClock, UuidV7Generator, RandomTokenGenerator
│   └── d1/
│       ├── schema.ts              tables; migrations/ is generated from it
│       ├── scope.ts               Scope: one attempt at a unit of work
│       ├── unitOfWork.ts          createUnitOfWork, createRepository, re-runs
│       ├── persistence.ts         every repository and unit of work, wired
│       └── repositories/
└── lib/                           Result, CodedError
```

## Domain

### Value object

```ts
export const MEMO_MAX_LENGTH = 100;

export type Memo = OneLineText<typeof MEMO_MAX_LENGTH> & {
  readonly [memoBrand]: true;
};

export const Memo = {
  parse: (raw: string) =>
    OneLineText.parse(raw, MEMO_MAX_LENGTH) as Result<
      Memo | null,
      InvalidOneLineText
    >,
};
```

- A `unique symbol` brand, and one factory that is the only way to make the value. No other code casts to it.
- A factory whose input can be wrong returns a `Result`. An empty id is a defect, so `UserId.create` throws.
- The factory only checks what the spec says. The format of an id is not part of it.

### Entity

```ts
export type PublishedStore = StoreBase &
  Readonly<{ kind: "published"; name: StoreName; place: Place }> &
  Publication;

export type LiveStore = DraftStore | PublishedStore;
export type Store = LiveStore | MergedStore;
```

- Entities are readonly data. Behaviors are pure functions in an object of the same name (`Save.combine`), which return a new value, or a `Result` when the spec names a failure.
- Each state is a member of a discriminated union, so that an impossible combination is a type error.
- `now` and new ids are arguments. The domain never calls `new Date()` or makes an id.
- `version` belongs to the repository. A behavior copies it and does not raise it.

### Port of a repository

```ts
export interface SaveRepository {
  find(userId: UserId, storeId: StoreId): Promise<Save | null>;
  insert(save: Save): Promise<Result<void, AlreadySaved>>;
  update(save: Save): Promise<Result<void, NotSaved>>;
}
```

- The methods are those of `spec/domains/`. Add a method with the first code that calls it; a method that throws "not implemented" breaks the contract for its callers.
- The error is part of the signature. What is not in it is a defect or an outage, and throws.

### Working across domains

A domain reaches another one through a port in `shared/ports/` (`SaverCounter`, `UserDirectory`, `UserAttachments`), implemented by the domain that owns the data on top of its repository. `${Domain}Tx` lists the ports of a scope:

```ts
export type BookmarkTx = StoreTx &
  Readonly<{ saves: SaveRepository; users: UserDirectory }>;
```

## Application

### Usecase

```ts
export type SaveStoreResult =
  | Readonly<{ kind: "Saved"; storeId: StoreId }>
  | Readonly<{ kind: "AlreadySaved" }>
  // ...
  | ConflictResult;

export async function saveStore({
  container: { unitsOfWork, clock },
  input: { userId, storeId },
}: ServiceArgs<{
  userId: UserId;
  storeId: StoreId;
}>): Promise<SaveStoreResult> {
  const now = clock.now();
  return runUnitOfWork<BookmarkTx, SaveStoreResult>(
    unitsOfWork.bookmark,
    async (tx, rollBack) => {
      const located = await StoreLocator.current(tx.stores, storeId);
      if (located.kind === "notFound") return { kind: "NotFound" };
      const { store } = located;
      const save = Save.create(userId, store.id, now);
      const added = await SaveRecorder.add(tx, save, store);
      return added.ok
        ? { kind: "Saved", storeId: store.id }
        : rollBack(added.error);
    },
  );
}
```

- The result has the kinds of the usecase in `spec/usecases/`, and `Conflict` when it uses a unit of work (`spec/domains/index.md` states it once for all of them). No others.
- Open the scope with `runUnitOfWork` (`application/runUnitOfWork.ts`), never with `run` itself. It turns the thrown `Conflict` into the result, and `rollBack(result)` undoes the scope and ends with that result.
- A usecase that takes the id of a store from outside goes through `StoreLocator.current`, which follows a merged store. One that changes a save the user has goes through `changeSave`.
- `clock.now()`, `idGenerator.newId()` and `tokenGenerator.generate()` are called before the scope, so that a re-run uses the same values.
- Return plain data for the screen, not entities, when the screen shows less than the entity holds.

### Rules inside a scope

- **`work` may run up to four times.** It has no effect outside the scope: no mail, no request, no upload, no counter. Do those before or after `run`.
- **Await each call before one that depends on it.** Others may go at once with `Promise.all`, which also turns lookups of different records into one round trip (`domain/bookmark/userAttachments.ts`). Each call then takes effect as a whole, but in no promised order: a count next to an insert may or may not include it. A call still running when `work` returns is an error.
- **Use `tx` only.** A method of `container.repositories` inside `work` is another scope: it does not see the writes of this one.
- **`run` inside `run` throws `NestedUnitOfWork`.** Pass `tx` to a function that has to join the scope.
- **An error `Result` does not roll back.** The writes before it are committed when `work` returns. To undo them, call `rollBack`, or throw in code that has no result to give.
- **`Conflict` is not `VersionConflict`.** The first means that other scopes kept getting in the way; the second that the user decided on an old version.

A single read or write needs no `run`: call the method on `container.repositories`.

### Container

`Container` (`application/di/types.ts`) is built per request and per cron by `createContainer(env)`. To add a port, add it to `Container` and to `createContainer`; to add a repository, also to `Repositories`, to the `Tx` of its domain, and to `adapters/d1/persistence.ts`. A new binding or variable goes in `ServerEnv` and in the three wrangler configs.

## Adapters

### Repository

A repository is a function from a `Scope` to the port. The same code serves inside and outside a unit of work.

```ts
export function createSaveRepository(scope: Scope): SaveRepository {
  const isStored = async (userId: UserId, storeId: StoreId) =>
    (await scope.lookup(saves, { userId, storeId }, [])) !== undefined;

  return {
    insert: (save) =>
      scope.inTurn(`save ${save.userId} ${save.storeId}`, async () => {
        if (await isStored(save.userId, save.storeId)) {
          return err({ kind: "AlreadySaved" });
        }
        scope.put(saves, toRow(save));
        return ok();
      }),
    // ...
  };
}
```

- Uniqueness is checked with a read. The commit validates it, so two inserts of the same key can't both pass, and `scope.inTurn` does the same for calls made at once in one scope. The unique index in the schema stays as a guard against writes from outside the app.
- `nextVersion` (`repositories/version.ts`) decides between `NotFound`, `VersionConflict` and the new version.
- Build the entity from a row inside `rehydrate`, which turns an invalid row into `DATA_INTEGRITY_ERROR`. It also converts the entity back and compares it with the row, so check in it only what that can't find: rules between values, such as ids that must not repeat.
- What a read has to select and how it has to order is in [`storage_design.md`](./storage_design.md#the-unit-of-work-on-d1).

### Changing the schema

Edit `schema.ts`, run `pnpm db:generate --name=<what_changes>`, review the SQL, and commit both. See [`runtime_cloudflare.md`](./runtime_cloudflare.md#d1-migrations) for the order of deployment.

## Errors

| What | Form | Location |
| --- | --- | --- |
| Expected failure in the domain and in ports | `Result<T, { kind }>` | next to the behavior; shared ones in `domain/shared/errors.ts` |
| Expected failure of a usecase | a member of its result union | the usecase |
| Contention that did not end, nested scope | `Conflict`, `NestedUnitOfWork` | `domain/shared/ports/unitOfWork.ts` |
| Not signed in or not allowed, found before the usecase is called | `UnauthorizedError`, `ForbiddenError`, thrown by the presentation layer | `application/errors.ts` |
| Not allowed, found by the domain or the usecase | `Forbidden`, as in the first two rows | `domain/shared/errors.ts` |
| Outage, invalid stored data | `SystemError` | `application/errors.ts` |
| Transport | `AppServerError` | `apps/web/app/presentation/errorResponse.ts` |

An exception class that reaches the presentation layer extends `CodedError` (`lib/error.ts`), and returns its own `kind`-tagged variant from `toSerialized()`. Give each class an `isXxx` guard: a subclass of `ApplicationError` checks `isApplicationError(error)` and its `kind`; a class outside that hierarchy declares a `Symbol.for(...)` brand and checks it with `hasBrand`. Add the variant to the `SerializedError` union in `errorResponse.ts`; the compiler then points at every table that needs an entry.

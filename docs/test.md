# Testing

Tests are classified along two axes: **layer × purpose**. A fast unit layer covers what is pure, and an integration layer checks the storage and its concurrency against a real D1.

## Test cases of the spec

Each row of `spec/testcases/` has one test whose name contains its ID:

```ts
it("TC-ports-saveRepository-05 refuses a second save of the same pair", async () => {
```

- Implement the precondition, the operation and the expectation of the row as they are written. When a row looks wrong, change the spec first.
- The ID goes in the name of the test, not of the `describe`. A row has one test, and further cases are tests without an ID.
- `pnpm check:testcases` lists the rows without a test, the IDs in several tests, and the IDs the spec doesn't have. `it.skip` and `it.todo` don't count. Give the start of the IDs to check a part: `pnpm check:testcases TC-ports-clock TC-store-claimStore`.

## Test layer classification

### Unit (`pnpm test:unit`)

- **Targets**: the pure parts: value objects, entities, domain services, and the scripts.
- **Dependencies**: none. Pass the time and the ids as values.
- **Naming**: `**/__tests__/<target>.test.ts`.

### Component (part of `pnpm test:unit`)

- **Targets**: what a client component shows in the branches E2E leaves out, such as which error message appears.
- **Dependencies**: Testing Library on `happy-dom`. The `web` project (`apps/web/vitest.config.ts`) includes TanStack Start's Vite plugin, which compiles the code for the client as in the app: a server function becomes a request to the server, and server-only code is removed. The plugin's Vitest support is experimental.
- **Naming**: `apps/web/app/**/__tests__/<Component>.test.tsx`. The `.tsx` extension puts the file in the `web` project.
- See the "Component test policy" section for how to write one.

### Integration (`pnpm test:integration`)

- **Targets**: repositories, units of work, usecases, and the Worker.
- **Dependencies**: a Workers isolate with an in-memory Miniflare D1, through `@cloudflare/vitest-plugin` (`vitest.config.integration.ts`). `packages/core/src/adapters/d1/__tests__/setup.ts` applies the committed migrations and empties the tables before each test. The plugin's Miniflare needs Node 22.19 or newer, above the `engines` floor the app runs on.
- **Naming**: `**/__tests__/<target>.integration.test.ts`.

### Property-based (fast-check)

- **Targets**: what has to hold for any input or any sequence of operations.
- **Naming**: `**/__tests__/<target>.property.test.ts`, or `<target>.property.integration.test.ts` when it needs D1.

### E2E (`pnpm test:e2e`)

- **Targets**: one happy path per scenario, and the promises of the frontend patterns (`docs/frontend_implementation_example.md`), checked in Chromium against the Cloudflare D1 build.
- **Dependencies**: Playwright Test. The script builds the app, migrates a fresh local D1 under `apps/web/.wrangler/e2e`, fills it with `pnpm db:seed`, and serves the build output with `wrangler dev`. Install the browser once with `pnpm --filter @repo/web exec playwright install chromium`, or name an installed one with `PLAYWRIGHT_CHROMIUM_PATH`.
- **Naming**: `apps/web/e2e/<feature>/<target>.spec.ts`. See the "E2E policy" section for what belongs here.

## Integration policy

- Build data with the functions of `packages/core/src/adapters/d1/__tests__/fixtures.ts` (`publishedStore`, `save`, `member`, …). They make version 1 of a valid entity; pass only what the test is about.
- There are no fakes of repositories or units of work. An in-memory imitation does not reproduce the rollback and the contention that these tests are for.
- **Concurrency**: start both calls with `Promise.all`, and assert what must hold whichever comes first. The `race` fixture tells which one succeeded. To fix the interleaving, wrap `env.DB` so that another write goes in right before the commit, as `committingAfter` in `scope.integration.test.ts` does.
- Write the test cases of a port that also has a fake as a function in `__tests__/<port>Contract.ts`, and run it for the adapter and for the fake (`placeDirectoryContract.ts`).
- A failure is part of the contract: check that nothing was written, not only the error.
- An FK violation makes workerd print `internal error` lines. They belong to the test that provokes it.

## Component test policy

- Component tests own the branches and the choice of error message. The optimistic display and the reconcile promises belong to E2E.
- Replace server functions with `vi.mock` on their `action.ts`; there is no server to answer them. Make one fail with an `AppServerError`, which is what the client receives.
- Assert on the text on screen, not on state or props.
- `happy-dom` does no layout. Don't assert on size, position, or visibility that depends on CSS.

## E2E policy

- Write an E2E test only for a promise of a frontend pattern, or for one happy path per scenario category. Branches, validation, and which error is shown belong to component, unit, and integration tests.
- Keep the E2E job on a PR within 5 minutes. When it goes over, apply these in order: shard it; run only `@smoke` tests on PRs and the full suite after merge or on a schedule; remove tests.
- A test that passes only on retry is flaky: find the cause and fix it. Don't skip it.
- Create delays and failures with `page.route`, never with a fixed wait. Record states that last only a moment with a `MutationObserver`; `expect(locator)` retries and misses them.
- All tests share one database and run in parallel. Give the data of each test unique names, and don't assert on the count or the order of a list others write to.

## Property tests on D1

`packages/core/src/adapters/d1/__tests__/unitOfWork.property.integration.test.ts` runs random units of work against D1 and compares them with a `Map`: one after another, and two at once, which must end like one order or the other. It also makes calls at once inside a scope, with the answers of D1 arriving in random order (`fc.scheduler`): `work` runs once, and some order of the calls explains every result and what is stored.

- **Cleanup**: the global `beforeEach` runs once per test, not once per fast-check run. Delete the rows in `asyncProperty(...).beforeEach(...)`.
- **Run count**: `FC_NUM_RUNS` sets it. The default is 100, and `.github/workflows/nightly.yml` uses 1000.

```bash
FC_NUM_RUNS=1000 pnpm test:integration:cf property.integration
```

## Commands

| Purpose | Command |
| --- | --- |
| Unit + integration | `pnpm test` |
| Unit only | `pnpm test:unit` |
| Integration only | `pnpm test:integration` |
| One integration file | `pnpm test:integration storeRepository` |
| E2E (not part of `pnpm test`) | `pnpm test:e2e` |
| Mutation (not part of `pnpm test`) | `pnpm test:mutation` |
| IDs of the test cases | `pnpm check:testcases` |

## Writing tests

- Write a test from the spec, before reading the implementation. A test fitted to the implementation shares its assumptions and misses the same mistakes.
- Pin the spec down with example tests first. Once several examples say the same thing, fold them into a property and keep only the examples worth reading as the spec.
- When a property test fails, add the shrunk input as an example test before fixing the bug.

## Mutation tests

`pnpm test:mutation` runs Stryker: it breaks `packages/core/src/domain` in small ways (mutants) and reruns the unit tests for each one. A mutant that survives is a change no test notices.

- It runs nightly and on demand (`.github/workflows/nightly.yml`), not on pull requests. The survivors are listed in the job log.
- The score is not enforced, and 100% is not the goal. Add a test when a survivor breaks the spec; leave the ones that do not change behavior.
- Changes to string literals are excluded in `stryker.config.json`.

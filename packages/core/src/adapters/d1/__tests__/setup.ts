import { applyD1Migrations, env } from "cloudflare:test";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { afterEach, beforeAll, beforeEach, expect } from "vitest";
import * as schema from "../schema";

const clearTables = () =>
  env.DB.batch([
    env.DB.prepare("PRAGMA defer_foreign_keys = ON"),
    ...Object.values(schema).map((table) =>
      env.DB.prepare(`DELETE FROM "${getTableConfig(table).name}"`),
    ),
  ]);

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.MIGRATIONS);
});

beforeEach(async () => {
  await clearTables();
});

afterEach(async () => {
  const { results } = await env.DB.prepare("SELECT 1 FROM _uow_guard").all();
  expect(results).toEqual([]);
});

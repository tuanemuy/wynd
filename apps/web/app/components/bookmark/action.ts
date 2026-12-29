import { createServerFn } from "@tanstack/react-start";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";
import { memoSchema, recordSchema, urlSaveSchema, visitSchema } from "./schema";

// The user is the one of the device, never one that the client names.

export const saveStoreFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(recordSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/saveStore"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { withNewUser } = await import("@/presentation/viewer");
    const storeId = StoreId.create(data.storeId);
    return withNewUser(container, (userId) =>
      module.saveStore({ container, input: { userId, storeId } }),
    );
  });

export const saveStoreByUrlFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(urlSaveSchema))
  .handler(async ({ data: { url, name, address, near } }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/saveStoreByUrl"),
    );
    const { GeoPoint } = await import("@repo/core/domain/shared/geo");
    const { StoreLink } = await import("@repo/core/domain/store/valueObject");
    const { listMySaves } = await import(
      "@repo/core/application/bookmark/listMySaves"
    );
    const { allowsIntake, withNewUser } = await import("@/presentation/viewer");
    // Neither a guest nor the limit is spent on what can't be saved anyway.
    const link = StoreLink.parse(url);
    if (!link.ok) return { kind: "InvalidUrl" as const };
    if (!(await allowsIntake(container))) {
      return { kind: "TooManyIntakes" as const };
    }
    const center = near && GeoPoint.create(near);
    return withNewUser(container, async (userId) => {
      const result = await module.saveStoreByUrl({
        container,
        input: {
          userId,
          url,
          name,
          address,
          near: center?.ok ? center.value : null,
        },
      });
      switch (result.kind) {
        case "AlreadySaved": {
          const input = { userId, categories: null };
          const saves = await listMySaves({ container, input });
          const save = saves.find(({ storeId }) => storeId === result.storeId);
          return { ...result, store: save?.store ?? null };
        }
        case "NotSavable":
          // Nothing of the store: it is not public. The URL is the user's own.
          return { ...result, link: link.value.url };
        default:
          return result;
      }
    });
  });

export const recordVisitFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(recordSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/recordVisit"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { getMySave } = await import(
      "@repo/core/application/bookmark/getMySave"
    );
    const { withNewUser } = await import("@/presentation/viewer");
    const storeId = StoreId.create(data.storeId);
    return withNewUser(container, async (userId) => {
      const args = { container, input: { userId, storeId } };
      const result = await module.recordVisit(args);
      if (result.kind !== "Visited") return result;
      // The visit is kept by now, and a failure would make the user repeat it.
      const mine = await getMySave(args).catch((error: unknown) => {
        container.logger.error("Counting the visits failed", { cause: error });
        return null;
      });
      const visitCount =
        mine?.kind === "Saved" ? mine.save.visits.length : null;
      return { ...result, visitCount };
    });
  });

export const unsaveStoreFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(recordSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/unsaveStore"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { withUser } = await import("@/presentation/viewer");
    const storeId = StoreId.create(data.storeId);
    return withUser(
      container,
      (userId) => module.unsaveStore({ container, input: { userId, storeId } }),
      { kind: "NotSaved" },
    );
  });

export const setMemoFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(memoSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/setMemo"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { withUser } = await import("@/presentation/viewer");
    const storeId = StoreId.create(data.storeId);
    return withUser(
      container,
      (userId) =>
        module.setMemo({
          container,
          input: { userId, storeId, memo: data.memo },
        }),
      { kind: "NotSaved" },
    );
  });

export const deleteVisitFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(visitSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@repo/core/application/bookmark/deleteVisit"),
    );
    const { StoreId } = await import("@repo/core/domain/shared/id");
    const { VisitId } = await import("@repo/core/domain/bookmark/valueObject");
    const { withUser } = await import("@/presentation/viewer");
    const storeId = StoreId.create(data.storeId);
    const visitId = VisitId.create(data.visitId);
    return withUser(
      container,
      (userId) =>
        module.deleteVisit({ container, input: { userId, storeId, visitId } }),
      { kind: "NotSaved" },
    );
  });

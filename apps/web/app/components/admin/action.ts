import { createServerFn } from "@tanstack/react-start";
import { storeParamsSchema } from "@/components/store/schema";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";
import {
  addStoreSchema,
  listingsSchema,
  reportClosingSchema,
  storeCommandSchema,
  surveyAreaSchema,
  surveyCenterSchema,
  surveyParamsSchema,
} from "./schema";

// Whether the device belongs to an admin is checked in `presentation/admin`.

export const loadListingsFn = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(listingsSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.loadListings(container, data);
  });

export const loadListingFn = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(storeParamsSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.loadListing(container, data.storeId);
  });

export const manageStoreFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(storeCommandSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.manageStore(container, data);
  });

export const closeReportFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(reportClosingSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.closeReport(container, data);
  });

export const addStoreFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(addStoreSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.addStore(container, data.url);
  });

export const loadSurveysFn = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .handler(async () => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.loadSurveys(container);
  });

export const findSurveyAddressFn = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(surveyCenterSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.loadSurveyAddress(container, data);
  });

export const startSurveyFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(surveyAreaSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.beginSurvey(container, data);
  });

export const cancelSurveyFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(surveyParamsSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/admin"),
    );
    return module.stopSurvey(container, data.surveyId);
  });

export type Listings = Exclude<
  Awaited<ReturnType<typeof loadListingsFn>>,
  { kind: "Forbidden" }
>;

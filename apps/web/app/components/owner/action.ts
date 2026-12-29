import { createServerFn } from "@tanstack/react-start";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";
import { ownerCommandSchema, ownerPageSchema, photoSchema } from "./schema";

// Whether an owner signed in on the device is checked in `presentation/owner`.

export const loadOwnerPageFn = createServerFn({ method: "GET" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(ownerPageSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/owner"),
    );
    return module.loadOwnerPage(container, data.storeId);
  });

export const runOwnerCommandFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(ownerCommandSchema))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/owner"),
    );
    return module.runOwnerCommand(container, data);
  });

const validatePhoto = validateInput(photoSchema);

export const uploadPhotoFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  // The parameter is what the caller sends.
  .validator((form: FormData) => validatePhoto(form))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/owner"),
    );
    return module.uploadPhoto(container, data);
  });

export type OwnerPage = Awaited<ReturnType<typeof loadOwnerPageFn>>;
type PageOf<K extends OwnerPage["kind"]> = Extract<OwnerPage, { kind: K }>;
export type OwnedStore = PageOf<"Owned">["store"];
export type Registration = PageOf<"Unregistered">["registration"];
export type PreviewedStore = NonNullable<PageOf<"SignedOut">["store"]>;

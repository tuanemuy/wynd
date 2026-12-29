import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { errorResponseMiddleware } from "@/presentation/errorResponseMiddleware";
import { loadServerDeps } from "@/presentation/serverAction";
import { validateInput } from "@/presentation/validator";

/** Far over what an email and the token of a link have. */
const MAX_INPUT = 4000;

export const requestLoginLinkFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(z.object({ email: z.string().max(MAX_INPUT) })))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/loginMail"),
    );
    return module.mailLoginLink(container, data.email);
  });

export const completeLoginFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .validator(validateInput(z.object({ token: z.string().max(MAX_INPUT) })))
  .handler(async ({ data }) => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/viewer"),
    );
    return module.signIn(container, data.token);
  });

export const logoutFn = createServerFn({ method: "POST" })
  .middleware([errorResponseMiddleware])
  .handler(async () => {
    const { container, module } = await loadServerDeps(
      () => import("@/presentation/viewer"),
    );
    await module.signOut(container);
    return { kind: "LoggedOut" as const };
  });

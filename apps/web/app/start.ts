import { getContainer } from "@repo/core/application/di/containerStore";
import { IMAGE_MAX_BYTES } from "@repo/core/domain/store/valueObject";
import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { appServerErrorAdapter } from "@/presentation/appServerErrorAdapter";

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
  // Compared only when the browser sends no `Sec-Fetch-Site`. Behind a proxy
  // `request.url` carries the internal scheme and host, so the public URL has
  // to be accepted as well.
  origin: async (origin, { request }) => {
    const { config } = await getContainer();
    return [request.url, config.appUrl].some(
      (url) => new URL(url).origin === origin,
    );
  },
});

/** A photo of the largest size, and what a form adds to it. */
const MAX_BODY_BYTES = IMAGE_MAX_BYTES + 64 * 2 ** 10;

/** Refuses a body before a server function reads all of it into memory. */
const bodyLimitMiddleware = createMiddleware().server(({ request, next }) =>
  Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES
    ? new Response(null, { status: 413 })
    : next(),
);

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, bodyLimitMiddleware],
  serializationAdapters: [appServerErrorAdapter],
}));

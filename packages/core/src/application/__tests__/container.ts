import { env } from "cloudflare:test";
import { createContainer } from "../di/serverCloudflare";

/** What the app runs with, over the bindings of the test Worker. */
export const container = createContainer(env);

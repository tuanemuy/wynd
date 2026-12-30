import type { Fetcher } from "@cloudflare/workers-types";

/**
 * Reads the static files of the Worker under `directory`, a URL of the app:
 * the binding only looks at the path, but the dev server also at the host.
 */
export const createAssetReader =
  (assets: Fetcher, directory: URL) =>
  async (file: string): Promise<Uint8Array> => {
    const url = new URL(file, directory).href;
    const response = await assets.fetch(url);
    if (!response.ok) throw new Error(`Status ${response.status} for ${url}`);
    return new Uint8Array(await response.arrayBuffer());
  };

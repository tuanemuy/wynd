import type { Fetcher } from "@cloudflare/workers-types";

/** Reads the static files of the Worker under `directory`. */
export const createAssetReader =
  (assets: Fetcher, directory: string) =>
  async (file: string): Promise<Uint8Array> => {
    // The binding only looks at the path.
    const response = await assets.fetch(`https://assets${directory}${file}`);
    if (!response.ok) {
      throw new Error(`Status ${response.status} for ${directory}${file}`);
    }
    return new Uint8Array(await response.arrayBuffer());
  };

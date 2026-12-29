import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { FONT_PARTS_FILE } from "@repo/core/adapters/preview/fontFiles";
import {
  listFontParts,
  readFontPart,
} from "@repo/core/adapters/preview/fontParts";
import type { Plugin } from "vite";

/**
 * Puts the font of the preview images among the static files, where the Worker
 * reads the few parts that an image needs. All of them would take most of the
 * 10 MB that a Worker may have.
 */
export function previewFonts(): Plugin {
  return {
    name: "wynd:preview-fonts",
    async config({ root = process.cwd() }) {
      const directory = join(root, "public/preview-fonts");
      await mkdir(directory, { recursive: true });
      const parts = await listFontParts();
      await writeFile(join(directory, FONT_PARTS_FILE), JSON.stringify(parts));
      for (const { file } of parts) {
        await writeFile(join(directory, file), await readFontPart(file));
      }
    },
  };
}

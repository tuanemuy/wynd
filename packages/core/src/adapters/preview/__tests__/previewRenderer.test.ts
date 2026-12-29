import { createFakePreviewRenderer } from "@repo/core/application/__tests__/previewRenderer";
import { createSampleMap } from "../../map/sampleMap";
import { createPreviewRenderer } from "../previewRenderer";
import { ENGINES, mapOf, readFont } from "./engines";
import {
  CAFE_LUNA,
  OSAKA,
  previewRendererContract,
} from "./previewRendererContract";

const map = mapOf(createSampleMap([CAFE_LUNA.location, OSAKA]));

previewRendererContract("resvg", () =>
  createPreviewRenderer(map, readFont, ENGINES),
);
previewRendererContract("fake", createFakePreviewRenderer);

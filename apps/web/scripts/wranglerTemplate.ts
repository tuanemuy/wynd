/** The outputs of the `wynd-cf-resources` Pulumi stack that a config needs. */
const OUTPUT_OF = {
  APP_URL: "exportedAppUrl",
  D1_DATABASE_ID: "databaseId",
  D1_DATABASE_NAME: "databaseName",
  R2_IMAGES_BUCKET_NAME: "imagesBucketName",
  R2_MAP_BUCKET_NAME: "mapBucketName",
  RESOURCE_PREFIX: "exportedPrefix",
} as const;

const isPlaceholder = (name: string): name is keyof typeof OUTPUT_OF =>
  Object.hasOwn(OUTPUT_OF, name);

/** Puts the outputs of the stack in the place of each `${NAME}`. */
export function renderWranglerConfig(
  template: string,
  outputs: Readonly<Record<string, unknown>>,
): string {
  return template.replace(/\$\{(\w+)\}/g, (_, name: string) => {
    if (!isPlaceholder(name)) {
      throw new Error(`The template has an unknown placeholder, ${name}`);
    }
    const value = outputs[OUTPUT_OF[name]];
    if (typeof value !== "string" || value === "") {
      throw new Error(
        `The stack has no output ${OUTPUT_OF[name]}. Run \`pulumi up\` first`,
      );
    }
    return value;
  });
}

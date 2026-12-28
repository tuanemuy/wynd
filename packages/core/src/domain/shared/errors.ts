/** Expected errors that mean the same in every domain. */
export type NotFound = Readonly<{ kind: "NotFound" }>;
export type Forbidden = Readonly<{ kind: "Forbidden" }>;
export type VersionConflict = Readonly<{ kind: "VersionConflict" }>;

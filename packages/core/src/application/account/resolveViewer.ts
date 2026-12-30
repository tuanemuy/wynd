import { User } from "@repo/core/domain/account/entity";
import type { AdminActor } from "@repo/core/domain/shared/actor";
import type { UserId } from "@repo/core/domain/shared/id";
import type { ServiceArgs } from "../types";

/** Who operates the device. A visitor has no records yet. */
export type Viewer =
  | Readonly<{ kind: "visitor" }>
  | Readonly<{ kind: "guest"; userId: UserId }>
  | Readonly<{
      kind: "member";
      userId: UserId;
      email: string;
      admin: AdminActor | null;
    }>;

export async function resolveViewer({
  container: { repositories, tokenGenerator },
  input: { token },
}: ServiceArgs<{ token: string | null }>): Promise<Viewer> {
  if (token === null) return { kind: "visitor" };
  const session = await repositories.sessions.find(tokenGenerator.hash(token));
  const user = session && (await repositories.users.findById(session.userId));
  if (!user) return { kind: "visitor" };
  return user.kind === "guest"
    ? { kind: "guest", userId: user.id }
    : {
        kind: "member",
        userId: user.id,
        email: user.email,
        admin: User.adminActor(user),
      };
}

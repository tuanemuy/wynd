import { getContainer } from "@repo/core/application/di/containerStore";
import type { SampleSignInAnswer } from "@repo/core/application/ports/sampleSignIn";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (character) => ESCAPES[character] ?? "");

const pageFor = (state: string) => `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>見本の同意画面</title>
<style>
  body { max-width: 480px; margin: 0 auto; padding: 24px 20px; font-family: sans-serif; }
  label, button { display: block; width: 100%; margin-top: 16px; }
  input, button { box-sizing: border-box; width: 100%; min-height: 44px; font-size: 16px; }
</style>
<h1>見本の同意画面</h1>
<p>手元の環境だけの画面です。Instagramにはつながりません。</p>
<form method="post">
  <input type="hidden" name="state" value="${escapeHtml(state)}">
  <label>ユーザー名 <input name="handle" value="mizune.example" required></label>
  <label>アカウントのID（省略できる） <input name="accountId"></label>
  <button name="answer" value="allow">許可する</button>
  <button name="answer" value="personal">個人アカウントで許可する</button>
  <button name="answer" value="refusePersonal">プロアカウントではないと断られる</button>
  <button name="answer" value="cancel">キャンセル</button>
  <button name="answer" value="outage">つながらない</button>
</form>
</html>`;

const formSchema = z.object({
  state: z.string(),
  handle: z.string().min(1),
  accountId: z.string(),
  answer: z.enum(["allow", "personal", "refusePersonal", "cancel", "outage"]),
});

const answerOf = ({
  answer,
  handle,
  accountId,
}: z.infer<typeof formSchema>): SampleSignInAnswer =>
  answer === "allow" || answer === "personal"
    ? {
        kind: "allow",
        account: {
          accountId: accountId || `sample-${handle}`,
          handle,
          professional: answer === "allow",
        },
      }
    : { kind: answer };

const empty = (status: number) => new Response(null, { status });

/** Stands in for the page of Instagram that asks an owner, on a local machine. */
export const Route = createFileRoute("/dev/instagram")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { sampleSignIn } = await getContainer();
        if (!sampleSignIn) return empty(404);
        const state = new URL(request.url).searchParams.get("state") ?? "";
        return new Response(pageFor(state), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
      POST: async ({ request }) => {
        const { sampleSignIn } = await getContainer();
        if (!sampleSignIn) return empty(404);
        const form = formSchema.safeParse(
          Object.fromEntries(await request.formData()),
        );
        if (!form.success) return empty(400);
        const { state } = form.data;
        return new Response(null, {
          status: 303,
          headers: {
            Location: sampleSignIn.answer(state, answerOf(form.data)),
          },
        });
      },
    },
  },
});

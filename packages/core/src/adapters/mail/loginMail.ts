import type { SentMail } from "@repo/core/application/ports/mailbox";

type MailContent = Omit<SentMail, "to">;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const EXPIRY = "このリンクは15分間、1回だけ使えます。";
const UNASKED =
  "心当たりがないときは、このメールを破棄してください。リンクを開かなければ、ログインされません。";

export function loginMailOf(siteName: string, url: string): MailContent {
  const [name, href] = [escapeHtml(siteName), escapeHtml(url)];
  const lead = "次のリンクを開くと、ログインできます。";
  const paste =
    "ホーム画面に置いたアプリでログインするときは、リンクをコピーして、アプリのアカウントに貼り付けてください。";
  return {
    subject: `${siteName} ログイン用のリンク`,
    text: [lead, url, paste, `${EXPIRY}\n${UNASKED}`, siteName].join("\n\n"),
    html: `<!doctype html>
<html lang="ja">
<body style="margin:0;padding:24px;background:#efedec;color:#0a0909;font-family:sans-serif;font-size:15px;line-height:1.6">
<div style="max-width:480px;margin:0 auto;padding:24px;background:#ffffff;border-radius:20px">
<p style="margin:0 0 16px;font-size:20px">${name}</p>
<p style="margin:0 0 16px">${lead}</p>
<p style="margin:0 0 16px"><a href="${href}" style="display:inline-block;padding:14px 24px;border-radius:14px;background:#302f31;color:#ffffff;text-decoration:none">ログインする</a></p>
<p style="margin:0 0 8px">${paste}</p>
<p style="margin:0 0 16px;word-break:break-all">${href}</p>
<p style="margin:0;color:#655f5b;font-size:13px">${EXPIRY}<br>${UNASKED}</p>
</div>
</body>
</html>`,
  };
}

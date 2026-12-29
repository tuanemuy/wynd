export type SentMail = Readonly<{
  to: string;
  subject: string;
  text: string;
  html: string;
}>;

/** The mails that the app kept instead of sending them, on a local machine. */
export interface Mailbox {
  /** Newest first. */
  mailsTo(email: string): readonly SentMail[];
}

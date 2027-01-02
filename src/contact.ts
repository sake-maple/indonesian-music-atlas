// The contact form: one visitor's message becomes one email to the owner. Nothing is saved.
export interface Message {
  name: string;
  email: string;
  message: string;
}
export type Post = (message: Message) => Promise<void>;

/**
 * Sends through Resend, or nothing if it isn't set up. Both settings are secrets of the host, because this repo is public.
 * Resend's own sender address only reaches the email address of the Resend account, so CONTACT_TO has to be that one.
 */
export function mailer(key = process.env.RESEND_API_KEY, to = process.env.CONTACT_TO): Post | undefined {
  if (!key || !to) return undefined;
  return async ({ name, email, message }) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: 'Indonesian Music Atlas <onboarding@resend.dev>',
        to: [to],
        reply_to: email, // so that Reply answers the visitor
        subject: `Music atlas: message from ${name.replace(/\s+/g, ' ').trim()}`,
        text: `${message.trim()}\n\n${name.trim()}\n${email}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // Not its text, which can have the owner's address in it.
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
  };
}

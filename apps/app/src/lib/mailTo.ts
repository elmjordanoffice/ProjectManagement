/**
 * The address that opens a message to somebody in the reader's own mail. Almodeer sends nothing itself. An e-mail address goes in as
 * one address and nothing more: no sign in it can fill in a subject, or name somebody else to send to.
 */
export const mailTo = (email: string, mail?: { subject: string; body: string }): string =>
  `mailto:${encodeURIComponent(email).replaceAll('%40', '@').replaceAll('%2B', '+')}${mail ? `?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body.replaceAll('\n', '\r\n'))}` : ''}`;

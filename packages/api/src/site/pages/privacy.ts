// /privacy (2026-12-01): what the site collects and why, in plain words.
// Written when Google Analytics went on the public pages and the weekly email
// got ready to send. Keep it true to what the code does: GTM on public pages
// only (googleTag in layout.ts), the subscription row and its consent record
// (POST /follow), Resend as the sender (lib/email.ts), the theme in
// localStorage (script.ts).

import { pageHead, shell } from "../layout";

export const PRIVACY_UPDATED = "1 December 2026";
/** Where a reader writes to see or remove what is kept about them. It must be
 *  a mailbox that is read. */
export const PRIVACY_CONTACT = "chris@canopticon.com";

export function renderPrivacy(opts: { signedIn?: boolean } = {}): string {
  const sec = (h: string, body: string) => `<h2>${h}</h2>${body}`;
  const body = `${pageHead({
    title: "Privacy",
    label: "The site",
    dek: "What this site collects, why, and how to have it removed.",
  })}<div class="col prose">
${sec(
  "Reading the site",
  "<p>Reading needs no account. Pages are served by Cloudflare, which keeps short-lived technical logs, such as IP addresses, to run and protect the service. Your choice of light or dark is kept in your own browser and is never sent anywhere.</p>",
)}
${sec(
  "Visit statistics",
  '<p>Public pages load Google Analytics, through Google Tag Manager, to count visits: the pages viewed, the site that sent you, your approximate location, and your device and browser. Google sets cookies to do this. The figures show which pieces are read and where readers come from. Nothing is sold.</p><p>To opt out, block cookies for this site in your browser, or install <a href="https://tools.google.com/dlpage/gaoptout" class="ulink">Google\'s opt-out add-on</a>.</p>',
)}
${sec(
  "Advertising",
  '<p>Some pages show ads through Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this site and to other sites. Google\'s advertising cookies let it and its partners serve ads to you based on those visits. <a href="https://policies.google.com/technologies/partner-sites" class="ulink">How Google uses information from sites that use its services</a> explains more.</p><p>You can turn off personalised ads in <a href="https://adssettings.google.com" class="ulink">Google\'s Ads Settings</a>, and opt out of other vendors\' cookies at <a href="https://youradchoices.ca" class="ulink">YourAdChoices.ca</a> or <a href="https://www.aboutads.info/choices" class="ulink">aboutads.info</a>.</p><p>Pages that show video from Parliament, CPAC or news outlets carry no ads.</p>',
)}
${sec(
  "The weekly email",
  "<p>If you subscribe, the site keeps your email address, the topics and kinds of piece you chose, and a record of your consent: when you subscribed, the IP address it came from and the exact wording you were shown, as Canada's anti-spam law asks. Nothing is sent until you confirm.</p><p>Emails go out through Resend, a delivery service, which handles your address only to deliver them. Every email has a one-click unsubscribe. Once you unsubscribe, nothing more is sent; the consent record is kept, because the law asks a sender to be able to show that consent was given.</p>",
)}
${sec(
  "Seeing or removing what is kept",
  `<p>Write to <a href="mailto:${PRIVACY_CONTACT}" class="ulink">${PRIVACY_CONTACT}</a> to ask what is kept about you, or to have your address removed.</p>`,
)}
${sec(
  "Who runs this site",
  `<p>Canopticon is published from Canada by Chris Telford. This page was last updated on ${PRIVACY_UPDATED}.</p>`,
)}
</div>`;
  return shell({
    title: "Privacy",
    description:
      "What canopticon.com collects (visit statistics and, for subscribers, an email address and consent record), why, and how to have it removed.",
    path: "/privacy",
    signedIn: opts.signedIn ?? false,
    body,
  });
}

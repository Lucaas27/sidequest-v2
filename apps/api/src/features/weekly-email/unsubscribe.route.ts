import { Hono } from "hono";

const path = "/weekly-email/unsubscribe";

// The token sits in the page's address, so the page is never kept and never passed on to another site.
const headers = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex",
};

function page(body: string): string {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sidequest weekly email</title>
<style>
/* Colours are the light theme's background, text, primary and onPrimary from design/tokens.json. */
body { font-family: system-ui, sans-serif; max-width: 30rem; margin: 3rem auto; padding: 0 1.25rem; line-height: 1.5; background: #FFF8F7; color: #271816; }
button { padding: 0.875rem 1.5rem; border: 0; border-radius: 999px; background: #B6201B; color: #FFFFFF; font: inherit; font-weight: 600; cursor: pointer; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

// The form has no action, so it posts to the page's own address, token included.
const askPage = page(`<h1>Stop the weekly email</h1>
<p>This should happen by itself. If it does not, tap the button.</p>
<form method="post"><button type="submit">Unsubscribe</button></form>
<script>document.forms[0].submit()</script>`);

const donePage = page(`<h1>You’re unsubscribed</h1>
<p>We won’t send you the weekly email any more.</p>
<p>Changed your mind? You can turn it on again in Profile in the Sidequest app.</p>`);

const brokenPage = page(`<h1>This unsubscribe link does not work</h1>
<p>Part of the link is missing. Open it again from the email, or turn the weekly email off in Profile in the Sidequest app.</p>`);

// Turns the weekly email off from the link in it, without signing in.
export function unsubscribeRoute(config: { database: D1Database }) {
  return (
    new Hono()
      // Changes nothing, because mail scanners open the links in emails.
      .get(path, (c) => (c.req.query("token") ? c.body(askPage, 200, headers) : c.body(brokenPage, 400, headers)))
      // Also what mail apps call for their own unsubscribe button. Their form body says nothing we need, so it is not read.
      .post(path, async (c) => {
        const token = c.req.query("token");
        if (!token) return c.body(brokenPage, 400, headers);
        await config.database
          .prepare('UPDATE "weekly_email" SET "on" = 0, "changedAt" = ? WHERE "token" = ? AND "on" = 1')
          .bind(new Date().toISOString(), token)
          .run();
        // The same answer whether or not the token is known, so the page tells nobody which tokens are real.
        return c.body(donePage, 200, headers);
      })
  );
}

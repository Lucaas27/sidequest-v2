import { appSignInUrl, SignInLink, type SignInOptions } from "@app/shared";
import { Hono } from "hono";

// The address and code sit in the page's address, so it is never kept and never passed on to another site.
const headers = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex",
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function page(body: string, head = ""): string {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sign in to Sidequest</title>
${head}<style>
/* Colours are the light theme's background, text, primary and onPrimary from design/tokens.json. */
body { font-family: system-ui, sans-serif; max-width: 30rem; margin: 3rem auto; padding: 0 1.25rem; line-height: 1.5; background: #FFF8F7; color: #271816; }
a.open { display: inline-block; padding: 0.875rem 1.5rem; border-radius: 999px; background: #B6201B; color: #FFFFFF; text-decoration: none; font-weight: 600; }
.code { font-size: 1.75rem; letter-spacing: 0.25em; font-weight: 700; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function openPage(target: string, code: string): string {
  const href = escapeHtml(target);
  return page(
    `<h1>Sign in to Sidequest</h1>
<p>Sidequest should open by itself. If it does not, tap the button.</p>
<p><a class="open" href="${href}">Open Sidequest</a></p>
<p>Or type this code in the app:</p>
<p class="code">${escapeHtml(code)}</p>`,
    `<meta http-equiv="refresh" content="0;url=${href}">\n`,
  );
}

const brokenPage = page(`<h1>This sign-in link does not work</h1>
<p>Open Sidequest and ask for a new sign-in email.</p>`);

export function signInRoute(config: { scheme: string; options: SignInOptions }) {
  return new Hono()
    .get("/sign-in/open", (c) => {
      const link = SignInLink.safeParse({ email: c.req.query("email"), code: c.req.query("code") });
      if (!link.success) return c.body(brokenPage, 400, headers);
      return c.body(openPage(appSignInUrl(config.scheme, link.data), link.data.code), 200, headers);
    })
    .get("/sign-in/options", (c) => c.json(config.options, 200, { "cache-control": "no-store" }));
}

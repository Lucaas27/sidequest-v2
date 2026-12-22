import type { ReactNode } from "react";

// What search engines and link previews read about a page: its one true address, a photo, and structured data.
export type PageShare = {
  // The page's own address, with no query or trailing slash.
  url: string;
  // A photo for link previews, or null when the page has none.
  image: string | null;
  // schema.org data already written with scriptJson, so it cannot close its script tag; null for none.
  jsonLd: string | null;
};

// A whole HTML page for a server to send: language, title, description and viewport around the page's own markup.
// React escapes the title and description, so listing text can never become markup.
export function PageDocument({
  title,
  description,
  share,
  children,
}: {
  title: string;
  description?: string;
  share?: PageShare;
  children?: ReactNode;
}) {
  return (
    <html lang="en-GB">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        {description ? <meta name="description" content={description} /> : null}
        {/* The same two links as in index.html; the files are in public/. */}
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {share ? <ShareTags title={title} description={description} share={share} /> : null}
      </head>
      <body>{children}</body>
    </html>
  );
}

function ShareTags({ title, description, share }: { title: string; description?: string; share: PageShare }) {
  return (
    <>
      <link rel="canonical" href={share.url} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      {description ? <meta property="og:description" content={description} /> : null}
      <meta property="og:url" content={share.url} />
      {share.image ? <meta property="og:image" content={share.image} /> : null}
      <meta name="twitter:card" content={share.image ? "summary_large_image" : "summary"} />
      {share.jsonLd ? (
        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: jsonLd comes from scriptJson, which escapes every "<".
          dangerouslySetInnerHTML={{ __html: share.jsonLd }}
        />
      ) : null}
    </>
  );
}

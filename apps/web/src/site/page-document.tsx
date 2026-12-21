import type { ReactNode } from "react";

// A whole HTML page for a server to send: language, title, description and viewport around the page's own markup.
// React escapes the title and description, so listing text can never become markup.
export function PageDocument({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <html lang="en-GB">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        {description ? <meta name="description" content={description} /> : null}
      </head>
      <body>{children}</body>
    </html>
  );
}

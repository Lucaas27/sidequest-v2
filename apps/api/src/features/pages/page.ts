import { borderWidth, fontSize, fonts, lineHeight, radius, space, type Theme, themeFor, touchTarget } from "@app/ui";

// The look the privacy and help pages share. Colours, fonts and sizes come from the design tokens.

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Sizes in rem, so they follow the text size the person chose in their browser.
const rem = (px: number) => `${px / 16}rem`;

const colours = (theme: Theme) =>
  `--background: ${theme.background}; --text: ${theme.text}; --secondary: ${theme.textSecondary}; --link: ${theme.primary}; --line: ${theme.line}; --quiet: ${theme.quiet};`;

const css = `:root { color-scheme: light dark; ${colours(themeFor("light"))} }
body { margin: 0; background: var(--background); color: var(--text); font-family: ${fonts.body.web}; font-size: ${rem(fontSize.md)}; line-height: ${lineHeight.body}; overflow-wrap: break-word; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
.page { max-width: 40rem; margin: 0 auto; padding: ${rem(space[5])} ${rem(space[4])} ${rem(space[7])}; }
.brand, h1, h2 { font-family: ${fonts.heading.web}; font-weight: 600; line-height: ${lineHeight.heading}; }
.brand { margin: 0 0 ${rem(space[5])}; font-size: ${rem(fontSize.lg)}; }
h1 { margin: 0 0 ${rem(space[4])}; font-size: ${rem(fontSize.xxl)}; }
h2 { margin: 0 0 ${rem(space[3])}; font-size: ${rem(fontSize.xl)}; }
p, ul { margin: 0 0 ${rem(space[3])}; }
ul { padding-left: ${rem(space[5])}; }
li { margin-bottom: ${rem(space[2])}; }
a { color: var(--link); }
section { padding: ${rem(space[5])} 0 ${rem(space[3])}; border-top: ${borderWidth}px solid var(--line); }
.panel { margin-bottom: ${rem(space[5])}; padding: ${rem(space[4])} ${rem(space[4])} ${rem(space[1])}; border-radius: ${radius.card}px; background: var(--quiet); }
footer { padding-top: ${rem(space[3])}; border-top: ${borderWidth}px solid var(--line); color: var(--secondary); }
footer a { display: inline-block; padding: ${rem((touchTarget.android - fontSize.md * lineHeight.body) / 2)} 0; }
@media (prefers-color-scheme: dark) { :root { ${colours(themeFor("dark"))} } }`;

// One heading and the text under it. The body is HTML; id makes an address that opens the page at this section.
export function section(heading: string, body: string, id?: string): string {
  return `<section${id ? ` id="${id}"` : ""}>
<h2>${heading}</h2>
${body.trim()}
</section>`;
}

type PageParts = {
  title: string;
  // HTML shown first, on a quiet panel.
  intro: string;
  sections: readonly string[];
  // The other page, linked at the bottom.
  other: { href: string; text: string };
};

export function page({ title, intro, sections, other }: PageParts): string {
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Sidequest</title>
<style>
${css}
</style>
</head>
<body>
<div class="page">
<p class="brand">Sidequest</p>
<main>
<h1>${title}</h1>
<div class="panel">
${intro.trim()}
</div>
${sections.join("\n")}
</main>
<footer><a href="${other.href}">${other.text}</a></footer>
</div>
</body>
</html>
`;
}

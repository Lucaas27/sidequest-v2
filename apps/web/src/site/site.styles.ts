import { borderWidth, breakpoint, colors, darkColors, fontSize, fonts, lineHeight, radius, space } from "@app/ui";

// The stylesheet every website page shares, built from the design tokens so no colour or size is typed in here:
// colours, type, icons, the header, store buttons, listing cards, section padding and the footer. A page puts its
// content inside an element with the class "site" and adds its own rules after these.
// Colours are CSS variables that switch with the computer's light or dark setting, as in design/website.html.

type ColorSet = { readonly [K in keyof typeof colors]: string };

const variables = (c: ColorSet) =>
  [
    `--primary:${c.primary}`,
    `--on-primary:${c.onPrimary}`,
    `--secondary:${c.secondary}`,
    `--chip-on:${c.chipOn}`,
    `--on-chip:${c.onChipOn}`,
    `--bg:${c.background}`,
    `--card:${c.card}`,
    `--quiet:${c.quiet}`,
    `--text:${c.text}`,
    `--text2:${c.textSecondary}`,
    `--line:${c.line}`,
  ].join(";");

export const px = (n: number) => `${n}px`;
export const line = `${px(borderWidth)} solid var(--line)`;
export const wide = `@media (min-width:${px(breakpoint.wide)})`;
export const max = px(breakpoint.maxContent);

export function siteCss(): string {
  return `
:root{${variables(colors)};--serif:${fonts.heading.web};--sans:${fonts.body.web};color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{${variables(darkColors)}}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--sans);font-size:${px(fontSize.md)};line-height:${lineHeight.body}}
.site a{color:inherit;text-decoration:none}
.site h1,.site h2,.site h3{font-family:var(--serif);font-weight:600;margin:0;line-height:${lineHeight.heading}}
.site h2{font-size:${px(fontSize.xl)}}
.site h3{font-size:${px(fontSize.lg)}}
.site p{margin:0}
.site .i{width:${px(space[4] + space[1])};height:${px(space[4] + space[1])};fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.site .i.lg{width:${px(space[5])};height:${px(space[5])}}
.site .i.sm{width:${px(space[4])};height:${px(space[4])}}
.site .wordmark{font-family:var(--serif);font-weight:600;font-size:${px(fontSize.xl)};letter-spacing:-.01em}
.site .wtop{display:flex;align-items:center;justify-content:space-between;gap:${px(space[3])};max-width:${max};margin:0 auto;padding:${px(space[3])} ${px(space[4])}}
.site .brandw{display:flex;align-items:center;gap:${px(space[2])};min-height:44px}
.site .link{display:inline-flex;align-items:center;gap:${px(space[1])};min-height:44px;color:var(--primary);font-weight:700}
.site .stores{display:flex;flex-wrap:wrap;gap:${px(space[3])};margin-top:${px(space[5])}}
.site .btn{display:inline-flex;align-items:center;justify-content:center;gap:${px(space[2])};min-height:56px;padding:0 ${px(space[5])};border-radius:${px(radius.pill)};font:inherit;font-weight:700;border:${line};background:var(--card);color:var(--text);text-align:center}
.site .stores .btn{padding:0 ${px(space[4])}}
.site .btn.primary{background:var(--primary);border-color:var(--primary);color:var(--on-primary)}
.site .btn:disabled{cursor:default}
.site .btn .s{display:grid;text-align:left;line-height:1.2}
.site .btn small{display:block;font-size:${px(fontSize.xs)};font-weight:500;line-height:1.1}
.site .card{height:100%;background:var(--card);border:${line};border-radius:${px(radius.card)};overflow:hidden}
.site .photo{position:relative;aspect-ratio:16/10;background:var(--quiet);overflow:hidden}
.site .photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.site .save{position:absolute;top:${px(space[3])};right:${px(space[3])};width:44px;height:44px;border-radius:${px(radius.pill)};background:var(--card);color:var(--text);display:grid;place-items:center}
.site .card-body{padding:${px(space[3])};display:grid;gap:${px(space[2])}}
.site .card-title{font-family:var(--serif);font-size:${px(fontSize.md)};font-weight:600;line-height:1.25}
.site .meta{display:flex;flex-wrap:wrap;gap:${px(space[1])} ${px(space[3])};font-size:${px(fontSize.sm)};color:var(--text2)}
.site .meta span{display:inline-flex;align-items:center;gap:${px(space[1])}}
.site .dist{color:var(--secondary);font-weight:700}
.site .price{color:var(--text);font-weight:700}
.site .tags{display:flex;flex-wrap:wrap;gap:${px(space[1])}}
.site .tag{font-size:${px(fontSize.xs)};font-weight:600;padding:2px ${px(space[2])};border-radius:${px(radius.pill)};background:var(--quiet);color:var(--text2)}
.site .tag.free{background:transparent;border:${px(borderWidth)} solid var(--secondary);color:var(--secondary);padding:1px ${px(space[2])}}
.site .inner{max-width:${max};margin:0 auto;padding:${px(space[7])} ${px(space[4])};display:grid;gap:${px(space[5])}}
.site footer{border-top:${line};color:var(--text2);font-size:${px(fontSize.sm)}}
.site footer .inner{padding:${px(space[5])} ${px(space[4])} ${px(space[7])};gap:${px(space[2])}}
${wide}{
.site .inner{padding:64px ${px(space[6])}}
.site .wtop{padding:${px(space[4])} ${px(space[6])}}
}
`;
}

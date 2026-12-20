import { borderWidth, breakpoint, colors, darkColors, fontSize, fonts, lineHeight, radius, space } from "@app/ui";

// The front page's stylesheet, built from the design tokens so no colour or size is typed in here.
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

const px = (n: number) => `${n}px`;
const line = `${px(borderWidth)} solid var(--line)`;
const wide = `@media (min-width:${px(breakpoint.wide)})`;
const max = px(breakpoint.maxContent);

export function landingCss(): string {
  return `
:root{${variables(colors)};--serif:${fonts.heading.web};--sans:${fonts.body.web};color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{${variables(darkColors)}}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--sans);font-size:${px(fontSize.md)};line-height:${lineHeight.body}}
.lp a{color:inherit;text-decoration:none}
.lp h1,.lp h2,.lp h3{font-family:var(--serif);font-weight:600;margin:0;line-height:${lineHeight.heading}}
.lp h2{font-size:${px(fontSize.xl)}}
.lp h3{font-size:${px(fontSize.lg)}}
.lp p{margin:0}
.lp .i{width:${px(space[4] + space[1])};height:${px(space[4] + space[1])};fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.lp .i.lg{width:${px(space[5])};height:${px(space[5])}}
.lp .i.sm{width:${px(space[4])};height:${px(space[4])}}
.lp .wordmark{font-family:var(--serif);font-weight:600;font-size:${px(fontSize.xl)};letter-spacing:-.01em}
.lp .wtop{display:flex;align-items:center;justify-content:space-between;gap:${px(space[3])};max-width:${max};margin:0 auto;padding:${px(space[3])} ${px(space[4])}}
.lp .brandw{display:flex;align-items:center;gap:${px(space[2])};min-height:44px}
.lp .link{display:inline-flex;align-items:center;gap:${px(space[1])};min-height:44px;color:var(--primary);font-weight:700}
.lp .hero{max-width:${max};margin:0 auto;padding:${px(space[5])} ${px(space[4])} ${px(space[7])};display:grid;gap:${px(space[6])}}
.lp .hero h1{font-size:${px(fontSize.hero)};letter-spacing:-.01em}
.lp .lead{font-size:${px(fontSize.lg)};color:var(--text2);max-width:34ch;margin-top:${px(space[3])}}
.lp .stores{display:flex;flex-wrap:wrap;gap:${px(space[3])};margin-top:${px(space[5])}}
.lp .btn{display:inline-flex;align-items:center;justify-content:center;gap:${px(space[2])};min-height:56px;padding:0 ${px(space[5])};border-radius:${px(radius.pill)};font:inherit;font-weight:700;border:${line};background:var(--card);color:var(--text);text-align:center}
.lp .stores .btn{padding:0 ${px(space[4])}}
.lp .btn.primary{background:var(--primary);border-color:var(--primary);color:var(--on-primary)}
.lp .btn:disabled{cursor:default}
.lp .btn .s{display:grid;text-align:left;line-height:1.2}
.lp .btn small{display:block;font-size:${px(fontSize.xs)};font-weight:500;line-height:1.1}
.lp .collage{display:grid;grid-template-columns:1fr 1fr;gap:${px(space[3])};margin:0;padding:0;list-style:none}
.lp .collage>li:first-child{grid-column:1/3}
.lp .card{height:100%;background:var(--card);border:${line};border-radius:${px(radius.card)};overflow:hidden}
.lp .photo{position:relative;aspect-ratio:16/10;background:var(--quiet);overflow:hidden}
.lp .photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.lp .save{position:absolute;top:${px(space[3])};right:${px(space[3])};width:44px;height:44px;border-radius:${px(radius.pill)};background:var(--card);color:var(--text);display:grid;place-items:center}
.lp .card-body{padding:${px(space[3])};display:grid;gap:${px(space[2])}}
.lp .card-title{font-family:var(--serif);font-size:${px(fontSize.md)};font-weight:600;line-height:1.25}
.lp .meta{display:flex;flex-wrap:wrap;gap:${px(space[1])} ${px(space[3])};font-size:${px(fontSize.sm)};color:var(--text2)}
.lp .meta span{display:inline-flex;align-items:center;gap:${px(space[1])}}
.lp .dist{color:var(--secondary);font-weight:700}
.lp .price{color:var(--text);font-weight:700}
.lp .tags{display:flex;flex-wrap:wrap;gap:${px(space[1])}}
.lp .tag{font-size:${px(fontSize.xs)};font-weight:600;padding:2px ${px(space[2])};border-radius:${px(radius.pill)};background:var(--quiet);color:var(--text2)}
.lp .tag.free{background:transparent;border:${px(borderWidth)} solid var(--secondary);color:var(--secondary);padding:1px ${px(space[2])}}
.lp .band{background:var(--quiet)}
.lp .inner{max-width:${max};margin:0 auto;padding:${px(space[7])} ${px(space[4])};display:grid;gap:${px(space[5])}}
.lp .towns{display:grid;grid-template-columns:1fr 1fr;gap:${px(space[3])};margin:0;padding:0;list-style:none}
.lp .town{display:grid;align-content:start;gap:${px(space[1])};min-height:88px;padding:${px(space[4])};border-radius:${px(radius.card)};background:var(--card);border:${line}}
.lp .town b{font-family:var(--serif);font-size:${px(fontSize.lg)}}
.lp .town small{color:var(--text2);font-size:${px(fontSize.sm)}}
.lp .steps{display:grid;gap:${px(space[4])};margin:0;padding:0;list-style:none}
.lp .step{display:grid;gap:${px(space[2])}}
.lp .n{width:44px;height:44px;border-radius:${px(radius.pill)};background:var(--chip-on);color:var(--on-chip);display:grid;place-items:center;font-weight:700}
.lp .sub{color:var(--text2);font-size:${px(fontSize.sm)}}
.lp footer{border-top:${line};color:var(--text2);font-size:${px(fontSize.sm)}}
.lp footer .inner{padding:${px(space[5])} ${px(space[4])} ${px(space[7])};gap:${px(space[2])}}
${wide}{
.lp .hero{grid-template-columns:1fr 1fr;align-items:center;padding:${px(space[7])} ${px(space[6])} 64px}
.lp .hero h1{font-size:${px(fontSize.heroWide)}}
.lp .inner{padding:64px ${px(space[6])}}
.lp .towns{grid-template-columns:repeat(4,1fr)}
.lp .steps{grid-template-columns:repeat(3,1fr);gap:${px(space[6])}}
.lp .wtop{padding:${px(space[4])} ${px(space[6])}}
}
`;
}

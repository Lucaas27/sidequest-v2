import { fontSize, radius, space } from "@app/ui";
import { line, max, px, siteCss, wide } from "../../site/site.styles";

// The front page's stylesheet: the shared site rules, then the hero, sample cards, town tiles, the all towns list and steps from
// design/website.html, all from the design tokens.

export function landingCss(): string {
  return `${siteCss()}
.lp .hero{max-width:${max};margin:0 auto;padding:${px(space[5])} ${px(space[4])} ${px(space[7])};display:grid;gap:${px(space[6])}}
.lp .hero h1{font-size:${px(fontSize.hero)};letter-spacing:-.01em}
.lp .lead{font-size:${px(fontSize.lg)};color:var(--text2);max-width:34ch;margin-top:${px(space[3])}}
.lp .collage{display:grid;grid-template-columns:1fr 1fr;gap:${px(space[3])};margin:0;padding:0;list-style:none}
.lp .collage>li:first-child{grid-column:1/3}
.lp .band{background:var(--quiet)}
.lp .towns{display:grid;grid-template-columns:1fr 1fr;gap:${px(space[3])};margin:0;padding:0;list-style:none}
.lp .town{height:100%;display:grid;align-content:start;gap:${px(space[1])};min-height:88px;padding:${px(space[4])};border-radius:${px(radius.card)};background:var(--card);border:${line}}
.lp .town b{font-family:var(--serif);font-size:${px(fontSize.lg)}}
.lp .town small{color:var(--text2);font-size:${px(fontSize.sm)}}
.lp .all-towns{display:grid;gap:${px(space[2])}}
.lp .all-towns h3{font-family:var(--sans);font-size:${px(fontSize.sm)};font-weight:700;color:var(--text2)}
.lp .all-towns ul{display:flex;flex-wrap:wrap;gap:0 ${px(space[4])};margin:0;padding:0;list-style:none}
.lp .all-towns a{display:inline-flex;align-items:center;min-height:${px(space[6])};color:var(--text2);font-size:${px(fontSize.sm)};text-decoration:underline;text-underline-offset:${px(space[1] / 2)}}
.lp .steps{display:grid;gap:${px(space[4])};margin:0;padding:0;list-style:none}
.lp .step{display:grid;gap:${px(space[2])}}
.lp .n{width:44px;height:44px;border-radius:${px(radius.pill)};background:var(--chip-on);color:var(--on-chip);display:grid;place-items:center;font-weight:700}
.lp .sub{color:var(--text2);font-size:${px(fontSize.sm)}}
${wide}{
.lp .hero{grid-template-columns:1fr 1fr;align-items:center;padding:${px(space[7])} ${px(space[6])} 64px}
.lp .hero h1{font-size:${px(fontSize.heroWide)}}
.lp .towns{grid-template-columns:repeat(4,1fr)}
.lp .steps{grid-template-columns:repeat(3,1fr);gap:${px(space[6])}}
}
`;
}

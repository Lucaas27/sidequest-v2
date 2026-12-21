import { fontSize, space } from "@app/ui";
import { max, px, siteCss, wide } from "../../site/site.styles";

// The town page's stylesheet: the shared site rules, then the heading, dates and a grid of cards, from the tokens.

export function townPageCss(): string {
  return `${siteCss()}
.tp .intro{max-width:${max};margin:0 auto;padding:${px(space[5])} ${px(space[4])} 0}
.tp .intro h1{font-size:${px(fontSize.xxl)};letter-spacing:-.01em}
.tp .dates{font-size:${px(fontSize.lg)};color:var(--text2);margin-top:${px(space[2])}}
.tp .listings .inner{padding-top:${px(space[5])}}
.tp .cards{display:grid;gap:${px(space[3])};margin:0;padding:0;list-style:none}
.tp .notice{color:var(--text2);font-size:${px(fontSize.lg)};max-width:40ch}
.tp footer a{color:var(--primary);font-weight:700}
${wide}{
.tp .intro{padding:${px(space[7])} ${px(space[6])} 0}
.tp .intro h1{font-size:${px(fontSize.hero)}}
.tp .listings .inner{padding-top:${px(space[6])}}
.tp .cards{grid-template-columns:repeat(3,1fr);gap:${px(space[4])}}
}
`;
}

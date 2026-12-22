import { fontSize, radius, space } from "@app/ui";
import { line, max, px, siteCss, wide } from "../../site/site.styles";

// The pick page's stylesheet: the shared site rules, then the Details layout from design/details.html, from the
// tokens. On a phone the main button stays at the bottom of the screen; on a wide screen it sits under the facts.

export function pickPageCss(): string {
  return `${siteCss()}
.pp .photo{aspect-ratio:4/3}
.pp .info{padding:${px(space[5])} ${px(space[4])} ${px(space[6])};display:grid;gap:${px(space[4])};align-content:start}
.pp h1{font-size:${px(fontSize.xxl)};overflow-wrap:anywhere}
.pp .from{font-size:${px(fontSize.sm)};color:var(--text2)}
.pp .facts{border-top:${line}}
.pp .fact{display:flex;gap:${px(space[3])};align-items:flex-start;padding:${px(space[3])} 0;border-bottom:${line}}
.pp .fact .i{margin-top:2px;color:var(--text2)}
.pp .fact div{display:grid}
.pp .fact small{color:var(--text2);font-size:${px(fontSize.sm)}}
.pp .about{white-space:pre-line;overflow-wrap:anywhere}
.pp .link{justify-self:start}
.pp .note{display:flex;gap:${px(space[2])};font-size:${px(fontSize.sm)};color:var(--text2)}
.pp .note .i{margin-top:3px}
.pp .bookbar{position:fixed;left:0;right:0;bottom:0;z-index:10;background:var(--card);border-top:${line};padding:${px(space[3])} ${px(space[4])} ${px(space[5])};display:flex;align-items:center;gap:${px(space[4])}}
.pp .bookbar .p{display:grid;line-height:1.2}
.pp .bookbar .p b{font-size:${px(fontSize.lg)}}
.pp .bookbar .p small{color:var(--text2);font-size:${px(fontSize.xs)}}
.pp .bookbar .btn{flex:1}
.pp.barred footer{padding-bottom:96px}
.pp .empty{display:grid;justify-items:center;text-align:center;gap:${px(space[4])};padding:${px(space[7])} ${px(space[4])}}
.pp .empty .art{width:96px;height:96px;border-radius:${px(radius.pill)};background:var(--quiet);color:var(--primary);display:grid;place-items:center}
.pp .empty .art .i{width:40px;height:40px}
.pp .empty h1{font-size:${px(fontSize.xl)}}
.pp .empty p{color:var(--text2);max-width:32ch}
.pp .actions{display:grid;gap:${px(space[2])};width:100%;max-width:360px}
.pp footer a{color:var(--primary);font-weight:700}
${wide}{
.pp .wrap{max-width:${max};margin:0 auto;padding:${px(space[6])} ${px(space[6])} 64px;display:grid;grid-template-columns:1.1fr 1fr;gap:${px(space[7])};align-items:start}
.pp .photo{border-radius:${px(radius.card)}}
.pp .info{padding:0}
.pp .bookbar{position:static;border:${line};border-radius:${px(radius.card)};padding:${px(space[4])}}
.pp.barred footer{padding-bottom:0}
}
`;
}

import {
  bookingFeeText,
  datedWhenText,
  type Listing,
  ListingSource,
  labelText,
  pickPageUrl,
  placeText,
  priceText,
  type Town,
  unsubscribeUrl,
} from "@app/shared";
import { borderWidth, colors, fontSize, fonts, lineHeight, radius, space } from "@app/ui";
import type { Message } from "../../mailer/mailer.ts";

// Writes the weekly email. The same input always gives exactly the same email, so a second try can be recognised as
// a repeat and is not sent twice: nothing here may read the clock or use chance.

export type WeeklyEmailInput = {
  town: Town;
  picks: readonly Listing[];
  // The website's address, from webOrigin in picks.logic.ts.
  webOrigin: string | null;
  apiOrigin: string;
  // The person's own token, for the link that turns the email off.
  token: string;
  now: Date | string;
};

export type WeeklyEmail = Pick<Message, "subject" | "text"> & Required<Pick<Message, "html" | "headers">>;

type PickText = {
  title: string;
  when: string;
  price: string;
  place: string;
  labels: string[];
  url: string;
  photo: string;
};

type Link = { text: string; url: string };

// Everything the email says, written once for both the html and the plain text.
type Words = {
  heading: string;
  intro: string;
  picks: PickText[];
  more: Link;
  why: string;
  unsubscribe: Link;
  support: Link;
  privacy: Link;
  fees: string[];
};

// Listing text on one line, so a line break in it cannot look like a new part of the email.
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

function wordsOf(input: WeeklyEmailInput, webOrigin: string): Words {
  const { town, picks, apiOrigin, token, now } = input;
  const things = picks.length === 1 ? "is 1 thing" : `are ${picks.length} things`;
  return {
    heading: `What’s on in ${town.name} this weekend`,
    intro: `Here ${things} to do in ${town.name} from Friday to Sunday.`,
    picks: picks.map((pick) => ({
      title: oneLine(pick.title),
      when: datedWhenText(pick, now) ?? "Date not confirmed yet",
      price: oneLine(priceText(pick)),
      place: oneLine(placeText(pick)),
      labels: pick.labels.map(labelText),
      url: pickPageUrl(webOrigin, town.slug, pick.id),
      photo: pick.photo,
    })),
    more: { text: `See more in ${town.name}`, url: `${webOrigin}/whats-on/${town.slug}` },
    why: "You get this email because you turned on the weekly email in the Sidequest app.",
    unsubscribe: { text: "Unsubscribe", url: unsubscribeUrl(apiOrigin, token) },
    support: { text: "Help", url: `${apiOrigin}/support` },
    privacy: { text: "Privacy", url: `${apiOrigin}/privacy` },
    // One note for each provider in the email, always in the same order.
    fees: ListingSource.options.filter((source) => picks.some((pick) => pick.source === source)).map(bookingFeeText),
  };
}

function plainText(words: Words): string {
  const line = (link: Link) => `${link.text}: ${link.url}`;
  return [
    words.heading,
    words.intro,
    ...words.picks.map((pick) =>
      [pick.title, pick.when, pick.price, pick.place, pick.labels.join(", "), pick.url].filter(Boolean).join("\n"),
    ),
    line(words.more),
    `${words.why}\n${line(words.unsubscribe)}`,
    `${line(words.support)}\n${line(words.privacy)}`,
    ...words.fees,
  ]
    .join("\n\n")
    .concat("\n");
}

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => entities[character] as string);

// Mail apps drop style sheets, so every rule is written on its element. The values come from the design tokens.
// Font names get single quotes, because the style itself sits in double quotes.
const serif = fonts.heading.web.replaceAll('"', "'");
const sans = fonts.body.web.replaceAll('"', "'");
const px = (n: number) => `${n}px`;
const line = `${px(borderWidth)} solid ${colors.line}`;
const heading = `margin:0;font-family:${serif};font-weight:600;line-height:${lineHeight.heading}`;
const styles = {
  body: `margin:0;padding:0;background:${colors.background};color:${colors.text};font-family:${sans};font-size:${px(fontSize.md)};line-height:${lineHeight.body}`,
  page: `max-width:560px;margin:0 auto;padding:${px(space[5])} ${px(space[4])};overflow-wrap:break-word`,
  brand: `margin:0 0 ${px(space[4])};font-family:${serif};font-weight:600;font-size:${px(fontSize.lg)}`,
  h1: `${heading};font-size:${px(fontSize.xl)}`,
  intro: `margin:${px(space[2])} 0 ${px(space[5])};color:${colors.textSecondary}`,
  card: `margin:0 0 ${px(space[4])};background:${colors.card};border:${line};border-radius:${px(radius.card)};overflow:hidden`,
  // The height is a limit and not a fixed size, so a blocked picture leaves no hole.
  photo: "display:block;width:100%;height:auto;max-height:240px;object-fit:cover;border:0",
  cardBody: `padding:${px(space[4])}`,
  h2: `${heading};font-size:${px(fontSize.lg)}`,
  title: `color:${colors.text};text-decoration:none`,
  when: `margin:${px(space[2])} 0 0;font-weight:700`,
  line: `margin:${px(space[1])} 0 0;color:${colors.textSecondary}`,
  price: `color:${colors.text};font-weight:700`,
  link: `color:${colors.primary};font-weight:700`,
  open: `margin:${px(space[3])} 0 0`,
  footer: `margin-top:${px(space[5])};padding-top:${px(space[4])};border-top:${line};color:${colors.textSecondary}`,
  paragraph: `margin:0 0 ${px(space[3])}`,
  small: `margin:0 0 ${px(space[2])};font-size:${px(fontSize.sm)}`,
} as const;

const style = (name: keyof typeof styles) => `style="${styles[name]}"`;
const link = ({ text, url }: Link) => `<a href="${escapeHtml(url)}" ${style("link")}>${escapeHtml(text)}</a>`;

function card(pick: PickText): string {
  const url = escapeHtml(pick.url);
  const labels = pick.labels.length > 0 ? `\n<p ${style("line")}>${escapeHtml(pick.labels.join(" · "))}</p>` : "";
  // The picture repeats the title's link, so a screen reader skips it and it has no words to show when blocked.
  return `<div ${style("card")}>
<a href="${url}" aria-hidden="true" tabindex="-1"><img src="${escapeHtml(pick.photo)}" alt="" width="560" ${style("photo")}></a>
<div ${style("cardBody")}>
<h2 ${style("h2")}><a href="${url}" ${style("title")}>${escapeHtml(pick.title)}</a></h2>
<p ${style("when")}>${escapeHtml(pick.when)}</p>
<p ${style("line")}><span ${style("price")}>${escapeHtml(pick.price)}</span> · ${escapeHtml(pick.place)}</p>${labels}
<p ${style("open")}>${link({ text: "See this pick", url: pick.url })}</p>
</div>
</div>`;
}

function htmlPage(words: Words): string {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(words.heading)}</title>
</head>
<body ${style("body")}>
<div ${style("page")}>
<p ${style("brand")}>Sidequest</p>
<h1 ${style("h1")}>${escapeHtml(words.heading)}</h1>
<p ${style("intro")}>${escapeHtml(words.intro)}</p>
${words.picks.map(card).join("\n")}
<p ${style("open")}>${link(words.more)}</p>
<div ${style("footer")}>
<p ${style("paragraph")}>${escapeHtml(words.why)}</p>
<p ${style("paragraph")}>${link(words.unsubscribe)}</p>
<p ${style("paragraph")}>${link(words.support)} · ${link(words.privacy)}</p>
${words.fees.map((fee) => `<p ${style("small")}>${escapeHtml(fee)}</p>`).join("\n")}
</div>
</div>
</body>
</html>
`;
}

// One person's weekly email, apart from their address. Throws when the website's address is not known, because every
// pick would link nowhere: write the emails before anything is marked as sent or handed to the mailer.
export function weeklyEmail(input: WeeklyEmailInput): WeeklyEmail {
  if (input.webOrigin === null) throw new Error("The website's address is not known. Set WEB_URL.");
  const words = wordsOf(input, input.webOrigin);
  return {
    subject: words.heading,
    text: plainText(words),
    html: htmlPage(words),
    headers: {
      "List-Unsubscribe": `<${words.unsubscribe.url}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

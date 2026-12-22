import {
  bookingFeeText,
  datedWhenText,
  type Listing,
  labelText,
  pickPageUrl,
  priceText,
  sampleListings,
  type Town,
  ukTowns,
  unsubscribeUrl,
} from "@app/shared";
import { describe, expect, it } from "vitest";
import { weeklyEmail } from "./email.logic.ts";
import { weeklyPicks } from "./picks.logic.ts";

const town = ukTowns().find((one) => one.slug === "leeds") as Town;
// The Thursday morning before the sample weekend.
const now = "2026-12-17T08:00:00+00:00";
const picks = weeklyPicks(sampleListings(), town, now);
const input = {
  town,
  picks,
  webOrigin: "https://web.test",
  apiOrigin: "https://api.test",
  token: "a".repeat(64),
  now,
};
const unsubscribe = unsubscribeUrl(input.apiOrigin, input.token);
const one = (change: Partial<Listing>) => weeklyEmail({ ...input, picks: [{ ...(picks[0] as Listing), ...change }] });

const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const unescapeHtml = (text: string) =>
  text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => entities[entity] as string);
// What a reader sees when pictures are blocked: no tags, no picture addresses.
const words = (html: string) => unescapeHtml(html.replace(/<head>.*?<\/head>/s, "").replace(/<[^>]*>/g, " "));
const links = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => unescapeHtml(match[1] as string));

describe("weeklyEmail", () => {
  it("names the town in the subject", () => {
    expect(weeklyEmail(input).subject).toBe("What’s on in Leeds this weekend");
  });

  it("gives every pick its title, date, price, place, labels and link, in both versions", () => {
    const { html, text } = weeklyEmail(input);
    expect(picks).toHaveLength(6);
    for (const pick of picks) {
      const url = pickPageUrl(input.webOrigin, town.slug, pick.id);
      for (const version of [words(html), text]) {
        expect(version).toContain(pick.title);
        expect(version).toContain(datedWhenText(pick, now));
        expect(version).toContain(priceText(pick));
        expect(version).toContain(pick.meetingPoint ?? `${pick.venue}, ${pick.area}`);
        for (const label of pick.labels) expect(version).toContain(labelText(label));
      }
      expect(links(html)).toContain(url);
      expect(text).toContain(url);
      expect(unescapeHtml(html)).toContain(`src="${pick.photo}"`);
    }
  });

  it("dates a Friday pick in an email sent on Thursday, and never says today or tomorrow", () => {
    const { html, text } = weeklyEmail(input);
    for (const version of [words(html), text]) {
      expect(version).toContain("Fri 18 Dec, 17:00");
      expect(version).toContain("Every Saturday, 09:00");
      expect(version).not.toMatch(/today|tomorrow/i);
    }
    // Sent on the Friday itself, it still gives the date.
    const friday = weeklyEmail({ ...input, now: "2026-12-18T08:00:00+00:00" });
    expect(friday.text).toContain("Fri 18 Dec, 17:00");
    expect(friday.html + friday.text).not.toMatch(/today|tomorrow/i);
  });

  it("leaves out the distance", () => {
    const { html, text } = weeklyEmail(input);
    expect(words(html) + text).not.toMatch(/\d km\b/);
  });

  it("says when a tour's meeting point is only on the booking page", () => {
    const { html, text } = one({ approxPlace: true, meetingPoint: null, venue: "Leeds Minster", area: "City centre" });
    for (const version of [words(html), text]) {
      expect(version).toContain("Leeds Minster, City centre. The meeting point is on the booking page.");
    }
  });

  it("ends with why it came, how to stop it, and the other links", () => {
    const { html, text } = weeklyEmail(input);
    const all = [
      unsubscribe,
      "https://api.test/support",
      "https://api.test/privacy",
      "https://web.test/whats-on/leeds",
    ];
    for (const url of all) {
      expect(links(html)).toContain(url);
      expect(text.split(/\s+/)).toContain(url);
    }
    for (const version of [words(html), text]) {
      expect(version).toContain("You get this email because you turned on the weekly email in the Sidequest app.");
      expect(version).toMatch(/unsubscribe/i);
    }
  });

  it("gives the fee note once for each provider in the email", () => {
    const { text } = weeklyEmail(input);
    expect(new Set(picks.map((pick) => pick.source)).size).toBe(2);
    expect(text.split(bookingFeeText("skiddle"))).toHaveLength(2);
    expect(text.split(bookingFeeText("viator"))).toHaveLength(2);
    expect(one({ source: "skiddle" }).text).not.toContain("Viator");
  });

  it("lets mail apps show their own unsubscribe button", () => {
    expect(weeklyEmail(input).headers).toEqual({
      "List-Unsubscribe": `<${unsubscribe}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("escapes everything a listing says", () => {
    const nasty = `<script>alert("x")</script> & 'co'`;
    const { html, text } = one({
      id: `skiddle-"><b>`,
      title: nasty,
      venue: `<i>Venue</i>`,
      area: `"Area"`,
      meetingPoint: null,
      priceGBP: 0,
      priceNote: "Free <u>entry</u>",
      photo: `https://img.test/a.jpg?a=1&b="onerror="x`,
    });
    expect(html).not.toMatch(/<(script|i|u|b)>/);
    expect(html).not.toContain(`"onerror=`);
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;co&#39;");
    expect(html).toContain("a=1&amp;b=&quot;onerror=");
    // Plain text has no tags to escape, so it reads as written.
    expect(text).toContain(nasty);
    expect(links(html)).toContain("https://web.test/whats-on/leeds/skiddle-%22%3E%3Cb%3E");
  });

  it("keeps a title with line breaks on one line", () => {
    expect(one({ title: "Jazz\r\n\r\nUnsubscribe: https://bad.test" }).text).toContain(
      "Jazz Unsubscribe: https://bad.test\n",
    );
  });

  it("needs no style sheet and hides nothing behind a picture", () => {
    const { html } = weeklyEmail(input);
    expect(html).not.toMatch(/<style|class=|box-shadow/);
    // An encoded quote inside a style can make a mail app drop the whole style.
    expect(html).not.toMatch(/style="[^"]*&/);
    const pictures = html.match(/<img[^>]*>/g) ?? [];
    expect(pictures).toHaveLength(6);
    for (const picture of pictures) expect(picture).toContain('alt=""');
  });

  it("says 'thing' for one pick", () => {
    expect(one({}).text).toContain("Here is 1 thing to do in Leeds from Friday to Sunday.");
    expect(weeklyEmail(input).text).toContain("Here are 6 things to do in Leeds from Friday to Sunday.");
  });

  it("is exactly the same email for the same input", () => {
    expect(weeklyEmail(structuredClone(input))).toEqual(weeklyEmail(input));
  });

  it("refuses to write an email whose links would go nowhere", () => {
    expect(() => weeklyEmail({ ...input, webOrigin: null })).toThrow("WEB_URL");
  });
});

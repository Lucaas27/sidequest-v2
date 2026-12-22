import { bookingFeeText, dailyFreePicks } from "@app/shared";
import { themeFor } from "@app/ui";
import { describe, expect, it } from "vitest";
import { pagesRoute } from "./pages.route.ts";

describe("GET /privacy and /support", () => {
  it.each(["/privacy", "/support"])("%s answers 200 HTML that caches for five minutes", async (path) => {
    const res = await pagesRoute.request(path, {}, {});
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect(await res.text()).toMatch(/^<!doctype html>/i);
  });

  it("shows SUPPORT_EMAIL escaped on the support page", async () => {
    const res = await pagesRoute.request("/support", {}, { SUPPORT_EMAIL: "a&b@x.y" });
    const html = await res.text();
    expect(html).toContain("a&amp;b@x.y");
    expect(html).not.toContain("a&b@x.y");
  });

  it("does not send people back to the app when there is no SUPPORT_EMAIL, as the app's Help row opens this page", async () => {
    const html = await (await pagesRoute.request("/support", {}, {})).text();
    expect(html).not.toContain("app's settings");
    expect(html).not.toContain("mailto:");
    expect(html).toContain("Our support address will be on this page soon");
  });

  it.each(["/privacy", "/support"])("%s uses the app's light and dark colours", async (path) => {
    const html = await (await pagesRoute.request(path, {}, {})).text();
    const [light, dark] = html.split("@media (prefers-color-scheme: dark)");
    expect(light).toContain(themeFor("light").background);
    expect(light).toContain(themeFor("light").text);
    expect(dark).toContain(themeFor("dark").background);
    expect(dark).toContain(themeFor("dark").text);
  });

  // One section of a page, from its heading to the next.
  const section = async (path: string, heading: string, env = {}) => {
    const html = await (await pagesRoute.request(path, {}, env)).text();
    return html.split("<h2>").find((part) => part.startsWith(`${heading}</h2>`)) ?? "";
  };
  const privacySection = (heading: string) => section("/privacy", heading);
  const supportEmail = "help@example.org";
  const helpSection = (heading: string) => section("/support", heading, { SUPPORT_EMAIL: supportEmail });

  it("says what the weekly email keeps, who sends it and both ways to stop it", async () => {
    const section = await privacySection("The weekly email");
    expect(section).toContain("only if you turn it on");
    expect(section).toContain("your choice, your town and the week we last sent it");
    expect(section).toContain("An email delivery service sends it for us");
    expect(section).toContain("unsubscribe link in the email");
    expect(section).toContain("turn off Weekly email in Profile");
    expect(section).toContain("Deleting your account deletes");
  });

  it("says the internet address is kept when someone signs in, and why", async () => {
    const section = await privacySection("Your account");
    expect(section).toContain("your email address");
    expect(section).toContain("your internet address");
    expect(section).toContain("the type of phone");
    expect(section).toContain("Apple or Google");
    expect(section).toContain("too many sign-in requests");
  });

  it("says what stays on the phone", async () => {
    const section = await privacySection("What stays on your phone");
    expect(section).toContain("without an account");
    expect(section).toContain("saved");
    expect(section).toContain("reminders");
  });

  it("says when location is asked for, where it goes and whether it is kept", async () => {
    const section = await privacySection("Your location");
    expect(section).toContain("only when you turn on Use my location");
    expect(section).toContain("find listings near you");
    expect(section).toContain("Skiddle");
    expect(section).toContain("do not save your location in our database");
    expect(section).toContain("up to 7 days");
  });

  it("says what is copied to the account", async () => {
    const section = await privacySection("Your saved things and choices");
    for (const kept of ["saved", "town", "filters", "moods", "reminder"]) expect(section).toContain(kept);
    expect(section).toContain("only when you sign in");
  });

  it("says what an error report holds", async () => {
    const section = await privacySection("Error reports");
    expect(section).toContain("what went wrong");
    expect(section).toContain("version of the app");
    expect(section).toContain("do not add your name, email address or location");
  });

  it("names each kind of company that receives data", async () => {
    const section = await privacySection("Who sees it");
    for (const who of ["Hosting", "Email delivery", "App updates", "Apple or Google", "Skiddle and Viator", "photos"]) {
      expect(section).toContain(who);
    }
    expect(section).toContain("do not sell your data");
  });

  it("says booking links may earn a fee", async () => {
    const section = await privacySection("Booking links");
    expect(section).toContain("may earn a small fee");
    expect(section).toContain("Your price stays the same");
  });

  it("says how long each thing is kept", async () => {
    const section = await privacySection("How long we keep things");
    for (const time of ["until you delete your account", "7 days", "5 minutes", "30 days"]) {
      expect(section).toContain(time);
    }
  });

  it("lists people's rights and links to the ICO", async () => {
    const section = await privacySection("Your rights");
    expect(section).toContain("https://ico.org.uk/");
    expect(section).toContain("within one month");
    expect(section).toContain('href="/support"');
  });

  it("covers children and the date of the last change", async () => {
    expect(await privacySection("Children")).toContain("18 and over");
    expect(await privacySection("Changes to this page")).toMatch(/Last changed: \d{1,2} [A-Z][a-z]+ 20\d\d/);
  });

  it("says who supplies the map and what they learn when it loads", async () => {
    const section = await privacySection("The map");
    expect(section).toContain("OpenFreeMap supplies the streets on the Map tab");
    expect(section).toContain("which area is being looked at");
    expect(section).toContain("your phone’s internet address");
    expect(await privacySection("Who sees it")).toContain("the map supplier");
  });

  it("says an account can be deleted in Profile", async () => {
    const section = await privacySection("Deleting your data");
    expect(section).toContain("in Profile in the app");
    expect(section).toContain("Delete my account");
    expect(section).not.toContain("ask us to delete");
  });

  it("answers the common questions on the help page", async () => {
    expect(await helpSection("Finding your town")).toContain("Tap the town name at the top of Explore");
    expect(await helpSection("Reminders")).toContain("notifications");
    expect(await helpSection("The weekly email")).toContain("Thursday");
    expect(await helpSection("Delete your account in the app")).toContain("Delete my account");
  });

  it("gives the real number of free picks", async () => {
    const section = await helpSection("Free picks each day");
    expect(section).toContain(`${dailyFreePicks("2026-12-21T12:00:00Z")} picks a day`);
    expect(section).toContain(`${dailyFreePicks("2026-12-26T12:00:00Z")} a day on Saturdays and Sundays`);
  });

  it("sends booking and refund questions to the provider, with the app's own fee words", async () => {
    const section = await helpSection("Booking and refunds");
    expect(section).toContain("refund");
    for (const source of ["skiddle", "viator"] as const) {
      expect(section).toContain(bookingFeeText(source).split(". ").slice(1).join(". "));
    }
  });

  it("explains how to delete an account without the app, at an address stores can link to", async () => {
    const html = await (await pagesRoute.request("/support", {}, { SUPPORT_EMAIL: supportEmail })).text();
    expect(html).toContain('<section id="delete-account">\n<h2>Delete your account without the app</h2>');
    const section = await helpSection("Delete your account without the app");
    expect(section).toContain("from the email address of your account");
    expect(section).toContain(`mailto:${supportEmail}`);
    expect(section).toContain("within one month");
  });

  it("keeps the section on deleting without the app when there is no SUPPORT_EMAIL", async () => {
    const without = await section("/support", "Delete your account without the app");
    expect(without).toContain("from the email address of your account");
    expect(without).not.toContain("mailto:");
  });
});

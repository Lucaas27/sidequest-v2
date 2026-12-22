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

  it("falls back to the app's settings without SUPPORT_EMAIL", async () => {
    const res = await pagesRoute.request("/support", {}, {});
    expect(await res.text()).toContain("Write to us through the app's settings");
  });

  // One section of the privacy page, from its heading to the next.
  const privacySection = async (heading: string) => {
    const html = await (await pagesRoute.request("/privacy", {}, {})).text();
    return html.split("<h2>").find((part) => part.startsWith(`${heading}</h2>`)) ?? "";
  };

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
    const section = await privacySection("What we keep");
    expect(section).toContain("your internet address");
    expect(section).toContain("too many sign-in requests");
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
});

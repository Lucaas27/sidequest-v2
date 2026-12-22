import { SignInOptions } from "@app/shared";
import { describe, expect, it } from "vitest";
import { signInRoute } from "./sign-in.route.ts";

const off = { enabled: false, email: false, apple: false, google: false };

describe("GET /sign-in/open", () => {
  const app = signInRoute({ scheme: "sidequest-v2", options: off });

  it("answers a page, never kept, that sends the browser on to the app with the address and code", async () => {
    const res = await app.request("/sign-in/open?email=a%2Bb%40example.com&code=012345");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    const html = await res.text();
    const target = "sidequest-v2://sign-in?email=a%2Bb%40example.com&amp;code=012345";
    expect(html).toContain(`<meta http-equiv="refresh" content="0;url=${target}">`);
    expect(html).toContain(`href="${target}">Open Sidequest</a>`);
    expect(html).toContain("012345");
  });

  it("uses the scheme it is given", async () => {
    const res = await signInRoute({ scheme: "other-scheme", options: off }).request(
      "/sign-in/open?email=person%40example.com&code=123456",
    );
    expect(await res.text()).toContain('href="other-scheme://sign-in?email=person%40example.com&amp;code=123456"');
  });

  it("answers 400 with no app link when the address or code is wrong", async () => {
    for (const query of [
      "",
      "?email=person%40example.com",
      "?email=x&code=123456",
      "?email=person%40example.com&code=12ab56",
    ]) {
      const res = await app.request(`/sign-in/open${query}`);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.text()).not.toContain("sidequest-v2://");
    }
  });

  it("writes nothing it was given into the page unescaped", async () => {
    const res = await app.request(`/sign-in/open?email=${encodeURIComponent('"><script>@example.com')}&code=123456`);
    expect(await res.text()).not.toContain("<script>@");
  });
});

describe("GET /sign-in/options", () => {
  it("answers the options it is given, never kept", async () => {
    const options = { enabled: true, email: true, apple: false, google: true };
    const res = await signInRoute({ scheme: "sidequest-v2", options }).request("/sign-in/options");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(SignInOptions.parse(await res.json())).toEqual(options);
  });
});

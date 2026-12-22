import { expect, test } from "vitest";
import { KeptStoreLinks, StoreLinksReply } from "./index.ts";

const appStore = "https://apps.apple.com/gb/app/sample/id123456789";
const googlePlay = "https://play.google.com/store/apps/details?id=com.example.sample";

test("StoreLinksReply is an https address or null for each store", () => {
  expect(StoreLinksReply.parse({ appStore, googlePlay })).toEqual({ appStore, googlePlay });
  expect(StoreLinksReply.safeParse({ appStore: null, googlePlay: null }).success).toBe(true);
  expect(StoreLinksReply.safeParse({ appStore: null }).success).toBe(false);
  for (const bad of ["http://apps.apple.com/app/id1", "javascript:alert(1)", "not a link", "", 42]) {
    expect(StoreLinksReply.safeParse({ appStore: bad, googlePlay: null }).success).toBe(false);
    expect(StoreLinksReply.safeParse({ appStore: null, googlePlay: bad }).success).toBe(false);
  }
});

test("KeptStoreLinks also says whether both stores gave a clear answer", () => {
  const links = { appStore, googlePlay: null };
  expect(KeptStoreLinks.safeParse({ links, whole: false }).success).toBe(true);
  expect(KeptStoreLinks.safeParse({ links }).success).toBe(false);
});

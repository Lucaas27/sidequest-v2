import { z } from "zod";

const httpsAddress = z.url({ protocol: /^https$/ });

// GET /whats-on/store-links.json on the website: the app's page in each store, or null while it is not there.
export const StoreLinksReply = z.object({
  appStore: httpsAddress.nullable(),
  googlePlay: httpsAddress.nullable(),
});
export type StoreLinksReply = z.infer<typeof StoreLinksReply>;

// The same links as the website keeps them. `whole` is false when a store failed to answer or its answer was unclear,
// so a null may only mean "not known".
export const KeptStoreLinks = z.object({
  links: StoreLinksReply,
  whole: z.boolean(),
});
export type KeptStoreLinks = z.infer<typeof KeptStoreLinks>;

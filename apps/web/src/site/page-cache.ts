// The part of Cloudflare's caches.default the website's Worker uses.
export type PageCache = {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
};

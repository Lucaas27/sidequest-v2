// The address that opens a listing in the app, for example sidequest-v2://listing/skiddle-1?town=leeds
// The town says where to look for it when the phone has not loaded it yet.
export function appListingUrl(scheme: string, id: string, townSlug: string): string {
  return `${scheme}://listing/${encodeURIComponent(id)}?${new URLSearchParams({ town: townSlug })}`;
}

// A pick's own page on the website, for example https://example.com/whats-on/leeds/skiddle-1
export function pickPageUrl(webOrigin: string, townSlug: string, id: string): string {
  return `${webOrigin}/whats-on/${townSlug}/${encodeURIComponent(id)}`;
}

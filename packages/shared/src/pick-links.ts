// The address that opens a listing in the app, for example sidequest-v2://listing/skiddle-1?town=leeds
// The town says where to look for it when the phone has not loaded it yet.
export function appListingUrl(scheme: string, id: string, townSlug: string): string {
  return `${scheme}://listing/${encodeURIComponent(id)}?${new URLSearchParams({ town: townSlug })}`;
}

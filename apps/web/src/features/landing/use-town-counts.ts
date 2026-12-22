import { TownCounts } from "@app/shared";
import { useEffect, useState } from "react";

/**
 * This weekend's count for each front page town, read once from `url` (the website's /town-counts.json). Null while
 * it is on its way, when there is no url, and when it cannot be read; the tiles then show no numbers.
 */
export function useTownCounts(url: string | undefined, fetcher: typeof fetch = fetch): Record<string, number> | null {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (!url) return;
    let current = true;
    fetcher(url)
      .then((response) => {
        if (!response.ok) throw new Error(`town counts answered ${response.status}`);
        return response.json();
      })
      .then((answer) => {
        const parsed = TownCounts.safeParse(answer);
        if (!parsed.success) throw new Error("town counts did not match TownCounts");
        if (current) setCounts(parsed.data.counts);
      })
      .catch((error) => {
        console.warn("front page: could not read the town counts", error);
      });
    return () => {
      current = false;
    };
  }, [url, fetcher]);

  return url ? counts : null;
}

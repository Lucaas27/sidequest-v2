import type { ReactNode } from "react";

// The footer every website page carries: the booking fee note, the listing sources and the copyright.
export function SiteFooter({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <footer>
      <div className="inner">
        <p>{name} may earn a fee when you book through our links. Your price stays the same.</p>
        <p>Listings from Skiddle and Viator. © 2026 {name}</p>
        {children}
      </div>
    </footer>
  );
}

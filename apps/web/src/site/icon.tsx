import type { ReactNode } from "react";

// A line icon drawn in the text colour, as in design/website.html.
export function Icon({ size, children }: { size?: "sm" | "lg"; children: ReactNode }) {
  return (
    <svg className={size ? `i ${size}` : "i"} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

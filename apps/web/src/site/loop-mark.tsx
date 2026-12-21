import { brandColors } from "@app/ui";

// The Loop mark from the design, in the brand colours.
export function LoopMark({ name }: { name: string }) {
  return (
    <svg width="36" height="36" viewBox="0 0 32 32" role="img" aria-label={`${name} Loop mark`}>
      <rect width="32" height="32" rx="8" fill={brandColors.cobalt} />
      <circle cx="23" cy="9.5" r="4" fill={brandColors.sun} />
      <path
        d="M7 25c5 0 3-7 9-7s4-6 9-5"
        stroke={brandColors.route}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="7" cy="25" r="2" fill={brandColors.route} />
    </svg>
  );
}

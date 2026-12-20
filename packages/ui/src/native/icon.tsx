import type { LucideIcon } from "lucide-react-native";
import { useTheme } from "./theme.tsx";

/** A line icon with the approved 1.8 stroke and round ends, in the text colour unless told otherwise. */
export function Icon({
  icon: Shape,
  size = 20,
  color,
}: {
  icon: LucideIcon;
  size?: 16 | 20 | 24 | 40;
  color?: string;
}) {
  const theme = useTheme();
  return (
    <Shape
      size={size}
      color={color ?? theme.text}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    />
  );
}

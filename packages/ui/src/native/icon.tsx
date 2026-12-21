import type { LucideIcon } from "lucide-react-native";
import { useTheme } from "./theme.tsx";

type IconProps = {
  icon: LucideIcon;
  size?: 16 | 20 | 24 | 28 | 40;
  color?: string;
  /** Fills the shape, as for a saved heart. Line icons are unfilled by default. */
  fill?: string;
};

/** A line icon with the approved 1.8 stroke and round ends, in the text colour unless told otherwise. */
export function Icon({ icon: Shape, size = 20, color, fill = "none" }: IconProps) {
  const theme = useTheme();
  return (
    <Shape
      size={size}
      color={color ?? theme.text}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={fill}
      aria-hidden
    />
  );
}

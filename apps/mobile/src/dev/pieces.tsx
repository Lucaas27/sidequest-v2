import type { Scheme } from "@app/ui";
import { space } from "@app/ui";
import {
  Body,
  Chip,
  CompactCard,
  Heading,
  Icon,
  LabelBadge,
  ListingCard,
  Logo,
  PrimaryButton,
  SchemeProvider,
  SecondaryButton,
  useTheme,
} from "@app/ui/native";
import {
  ChevronDown,
  Compass,
  ExternalLink,
  Heart,
  Map as MapIcon,
  SlidersHorizontal,
  Sparkles,
  User,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { ScrollView, View } from "react-native";

// Display copy from design/explore.html. This is preview text for the developer screen, not listing data.
const photo = "https://images.unsplash.com/photo-1512389142860-9c449e58a543?w=640&q=70";
const market = {
  photo,
  title: "Christmas Night Market and Live Folk",
  when: "Today, 17:00",
  price: "Free",
  distance: "0.8 km",
  labels: [{ text: "Free", tone: "free" as const }, { text: "Family" }],
};

const schemes: { key: Scheme | null; label: string; id: string }[] = [
  { key: null, label: "Phone", id: "scheme-phone" },
  { key: "light", label: "Light", id: "scheme-light" },
  { key: "dark", label: "Dark", id: "scheme-dark" },
];

/** Every shared phone piece, in light or dark, for checking against the mockups. */
export function Pieces() {
  const [scheme, setScheme] = useState<Scheme | null>(null);
  return (
    <SchemeProvider scheme={scheme}>
      <PiecesBody scheme={scheme} onScheme={setScheme} />
    </SchemeProvider>
  );
}

function PiecesBody({ scheme, onScheme }: { scheme: Scheme | null; onScheme: (s: Scheme | null) => void }) {
  const theme = useTheme();
  const [saved, setSaved] = useState(true);
  const [day, setDay] = useState("Today");
  return (
    <View style={{ backgroundColor: theme.background, padding: space[4], gap: space[4] }}>
      <Heading level={2}>Pieces</Heading>
      <Row>
        {schemes.map((s) => (
          <Chip key={s.id} testID={s.id} label={s.label} selected={scheme === s.key} onPress={() => onScheme(s.key)} />
        ))}
      </Row>
      <Logo />
      <Heading>What’s on tonight</Heading>
      <Body tone="secondary" size="sm">
        Friday 18 December · 42 sidequests near you
      </Body>
      <Row>
        {["Today", "Tomorrow", "This weekend"].map((d) => (
          <Chip key={d} label={d} selected={day === d} onPress={() => setDay(d)} />
        ))}
      </Row>
      <Row>
        <Chip label="All filters" icon={SlidersHorizontal} />
        <Chip label="Under £20" selected trailingIcon={ChevronDown} />
      </Row>
      <ListingCard {...market} saved={saved} onToggleSave={() => setSaved((s) => !s)} />
      <Heading level={2}>New this week</Heading>
      <ScrollView horizontal contentContainerStyle={{ gap: space[3] }}>
        <CompactCard
          photo="https://example.invalid/no-photo.jpg"
          title="Late opening: winter print fair"
          when="Today, 18:00"
          price="Free"
          distance="0.9 km"
          labels={[{ text: "Free", tone: "free" }, { text: "Accessible / relaxed" }]}
        />
        <CompactCard
          photo={null}
          title="Fresh Faces comedy night"
          when="Every Tuesday, 20:00"
          price="£5"
          distance="1.9 km"
          labels={[{ text: "Adults only" }]}
        />
      </ScrollView>
      <Row>
        <LabelBadge text="Free" tone="free" />
        <LabelBadge text="Family" />
        <LabelBadge text="Adults only" />
      </Row>
      <Row>
        <Icon icon={Compass} size={24} />
        <Icon icon={MapIcon} size={24} />
        <Icon icon={Heart} size={24} />
        <Icon icon={User} size={24} />
      </Row>
      <PrimaryButton label="Help me choose" icon={Sparkles} />
      <PrimaryButton label="Book on Viator" icon={ExternalLink} iconPosition="end" block />
      <SecondaryButton label="Back to saved" block />
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2], alignItems: "center" }}>{children}</View>
  );
}

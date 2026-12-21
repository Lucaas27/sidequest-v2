import { borderWidth } from "@app/ui";
import { Icon, useTheme } from "@app/ui/native";
import { Tabs } from "expo-router";
import { Compass, Heart, type LucideIcon, Map as MapIcon, User } from "lucide-react-native";

const tabs: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "index", title: "Explore", icon: Compass },
  { name: "map", title: "Map", icon: MapIcon },
  { name: "saved", title: "Saved", icon: Heart },
  { name: "profile", title: "Profile", icon: User },
];

// The tab bar from design/: card background, a 1 px line on top, the active tab in the primary colour.
export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.line, borderTopWidth: borderWidth },
        tabBarLabelStyle: { fontWeight: "600" },
        sceneStyle: { backgroundColor: theme.background },
      }}
    >
      {tabs.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarButtonTestID: `tab-${name}`,
            tabBarIcon: ({ color }) => <Icon icon={icon} size={24} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}

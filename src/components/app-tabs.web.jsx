import { usePathname } from "expo-router";
import {
  TabList,
  TabSlot,
  Tabs,
  TabTrigger,
} from "expo-router/ui";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text } from "react-native";

const COLORS = {
  white: "#FFFFFF",
  beige: "#E9DED4",
  muted: "#9B8C91",
  roseDark: "#B96F88",
  roseTint: "#FBF0F3",
  text: "#393238",
};

const tabs = [
  {
    name: "index",
    label: "Inicio",
    path: "/",
    href: "/(app)",
    icon: { ios: "house.fill", android: "home", web: "home" },
  },
  {
    name: "agenda",
    label: "Agenda",
    path: "/agenda",
    href: "/(app)/agenda",
    icon: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  },
  {
    name: "clientes",
    label: "Clientes",
    path: "/clientes",
    href: "/(app)/clientes",
    icon: { ios: "person.2.fill", android: "groups", web: "groups" },
  },
  {
    name: "servicios",
    label: "Servicios",
    path: "/servicios",
    href: "/(app)/servicios",
    icon: { ios: "scissors", android: "content_cut", web: "content_cut" },
  },
  {
    name: "mas",
    label: "Más",
    path: "/mas",
    href: "/(app)/mas",
    icon: { ios: "ellipsis", android: "more_horiz", web: "more_horiz" },
  },
];

export default function AppTabs() {
  const pathname = usePathname();

  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList style={styles.tabList}>
        {tabs.map((tab) => {
          const isActive = pathname === tab.path;

          return (
            <TabTrigger
              key={tab.name}
              name={tab.name}
              href={tab.href}
              asChild>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={({ pressed }) => [
                  styles.tabButton,
                  isActive && styles.activeTab,
                  pressed && styles.pressed,
                ]}>
                <SymbolView
                  name={tab.icon}
                  tintColor={isActive ? COLORS.roseDark : COLORS.muted}
                  size={19}
                />
                <Text style={[styles.tabLabel, isActive && styles.activeLabel]}>
                  {tab.label}
                </Text>
              </Pressable>
            </TabTrigger>
          );
        })}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: {
    backgroundColor: COLORS.white,
    flex: 1,
  },
  slot: {
    flex: 1,
    paddingBottom: 88,
  },
  tabList: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 22,
    borderWidth: 1,
    bottom: 12,
    elevation: 8,
    flexDirection: "row",
    justifyContent: "space-around",
    maxWidth: 660,
    paddingHorizontal: 6,
    paddingVertical: 7,
    position: "absolute",
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    width: "94%",
    zIndex: 10,
  },
  tabButton: {
    alignItems: "center",
    borderRadius: 15,
    flex: 1,
    gap: 3,
    justifyContent: "center",
    minHeight: 56,
    paddingHorizontal: 3,
    paddingVertical: 5,
  },
  activeTab: {
    backgroundColor: COLORS.roseTint,
  },
  tabLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "500",
  },
  activeLabel: {
    color: COLORS.roseDark,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.72,
  },
});

import { NativeTabs } from "expo-router/native-tabs";

const COLORS = {
  white: "#FFFFFF",
  muted: "#9B8C91",
  roseDark: "#B96F88",
  roseTint: "#F8EAF0",
};

const tabs = [
  {
    name: "index",
    label: "Inicio",
    sf: "house.fill",
    md: "home",
  },
  {
    name: "agenda",
    label: "Agenda",
    sf: "calendar",
    md: "calendar_month",
  },
  {
    name: "clientes",
    label: "Clientes",
    sf: "person.2.fill",
    md: "groups",
  },
  {
    name: "servicios",
    label: "Servicios",
    sf: "scissors",
    md: "content_cut",
  },
  {
    name: "mas",
    label: "Más",
    sf: "ellipsis",
    md: "more_horiz",
  },
];

export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={COLORS.white}
      indicatorColor={COLORS.roseTint}
      iconColor={{ default: COLORS.muted, selected: COLORS.roseDark }}
      labelStyle={{
        default: { color: COLORS.muted, fontSize: 10 },
        selected: { color: COLORS.roseDark, fontSize: 10, fontWeight: "600" },
      }}
      labelVisibilityMode="labeled"
      rippleColor={COLORS.roseTint}>
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

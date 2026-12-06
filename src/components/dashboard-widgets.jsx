import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

const COLORS = {
  white: "#FFFFFF",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  gold: "#C6A46A",
  text: "#393238",
  muted: "#81777C",
  roseTint: "#FBF0F3",
};

export function SectionHeading({ title, subtitle, action, href }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {action && href ? (
        <Link href={href} asChild>
          <Pressable
            accessibilityRole="link"
            style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}>
            <Text style={styles.sectionActionText}>{action}</Text>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
        </Link>
      ) : null}
    </View>
  );
}

export function MetricCard({ title, value, note, icon, style }) {
  return (
    <View style={[styles.metricCard, style]}>
      <View style={styles.metricTop}>
        <View style={styles.metricIcon}>
          <SymbolView name={icon} tintColor={COLORS.roseDark} size={19} />
        </View>
        <Text style={styles.metricValue}>{value}</Text>
      </View>
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={styles.metricNote}>{note}</Text>
    </View>
  );
}

export function QuickActionCard({ href, title, description, icon, style }) {
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [
          styles.quickCard,
          style,
          pressed && styles.pressed,
        ]}>
        <View style={styles.quickIcon}>
          <SymbolView name={icon} tintColor={COLORS.roseDark} size={20} />
        </View>
        <Text style={styles.quickTitle}>{title}</Text>
        <Text style={styles.quickDescription}>{description}</Text>
      </Pressable>
    </Link>
  );
}

export function EmptyState({ icon, title, description, action, href }) {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <SymbolView name={icon} tintColor={COLORS.roseDark} size={23} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {action && href ? (
        <Link href={href} asChild>
          <Pressable
            accessibilityRole="link"
            style={({ pressed }) => [
              styles.emptyAction,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.emptyActionText}>{action}</Text>
          </Pressable>
        </Link>
      ) : null}
    </View>
  );
}

export function WorkspaceSection({
  title,
  description,
  emptyTitle,
  emptyDescription,
  icon,
  action,
  onAction,
}) {
  return (
    <View style={styles.workspaceContent}>
      <View style={styles.workspaceHeader}>
        <Text style={styles.workspaceEyebrow}>YASIRA STUDIO</Text>
        <Text style={styles.workspaceTitle}>{title}</Text>
        <Text style={styles.workspaceDescription}>{description}</Text>
      </View>
      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyDescription}
      />
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
          ]}>
          <Text style={styles.primaryButtonText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  headingCopy: {
    flex: 1,
    gap: 3,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  sectionAction: {
    alignItems: "center",
    flexDirection: "row",
    gap: 3,
    paddingVertical: 8,
  },
  sectionActionText: {
    color: COLORS.roseDark,
    fontSize: 13,
    fontWeight: "700",
  },
  actionChevron: {
    color: COLORS.roseDark,
    fontSize: 21,
    lineHeight: 22,
  },
  metricCard: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 132,
    padding: 14,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 10,
    elevation: 1,
  },
  metricTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  metricIcon: {
    alignItems: "center",
    backgroundColor: COLORS.roseTint,
    borderRadius: 12,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  metricValue: {
    color: COLORS.text,
    fontSize: 25,
    fontWeight: "700",
  },
  metricTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 12,
  },
  metricNote: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  quickCard: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 126,
    padding: 14,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 10,
    elevation: 1,
  },
  quickIcon: {
    alignItems: "center",
    backgroundColor: COLORS.roseTint,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    marginBottom: 11,
    width: 38,
  },
  quickTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  quickDescription: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingVertical: 26,
    shadowColor: COLORS.text,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 10,
    elevation: 1,
  },
  emptyIcon: {
    alignItems: "center",
    backgroundColor: COLORS.roseTint,
    borderRadius: 25,
    height: 50,
    justifyContent: "center",
    marginBottom: 12,
    width: 50,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    maxWidth: 440,
    textAlign: "center",
  },
  emptyAction: {
    backgroundColor: COLORS.roseDark,
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  emptyActionText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  workspaceContent: {
    alignSelf: "center",
    gap: 20,
    maxWidth: 900,
    paddingBottom: 32,
    paddingHorizontal: 20,
    paddingTop: 26,
    width: "100%",
  },
  workspaceHeader: {
    gap: 6,
  },
  workspaceEyebrow: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
  },
  workspaceTitle: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: "700",
  },
  workspaceDescription: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  primaryButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.roseDark,
    borderRadius: 12,
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.74,
  },
});

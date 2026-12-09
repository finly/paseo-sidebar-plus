import type { PluginAgentSnapshot, PluginTheme } from "@getpaseo/plugin";
import type { WorkspaceRef } from "@getpaseo/plugin/client";
import { useAgents } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { memo, useEffect, useMemo } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { useT } from "./i18n";

/** Label the paseo-bots plugin puts on the agents it runs; the value is the bot id. */
export const BOT_LABEL = "paseo-bots.bot";

const SWAY_DEGREES = 8;
const SWAY_PERIOD_MS = 1600;
const SWAY_STEPS = 16;

/** Whether the agent is run by a bot. Older hosts may send snapshots without labels. */
export function isBotAgent(agent: PluginAgentSnapshot): boolean {
  return Boolean(agent.labels?.[BOT_LABEL]);
}

/** Starting or working, as the chip counts. */
function isWorking(agent: PluginAgentSnapshot): boolean {
  return agent.status === "running" || agent.status === "initializing";
}

// One sway shared by every working badge, as the status ring shares its rotation: badges stay in phase
// and a sidebar full of bots still runs a single animation.
const sway = new Animated.Value(0);
let swayCount = 0;
let swayLoop: Animated.CompositeAnimation | null = null;

function acquireSway() {
  swayCount += 1;
  if (swayCount > 1) return;
  sway.setValue(0);
  swayLoop = Animated.loop(
    Animated.timing(sway, {
      toValue: 1,
      duration: SWAY_PERIOD_MS,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
    }),
  );
  swayLoop.start();
}

function releaseSway() {
  swayCount -= 1;
  if (swayCount > 0) return;
  swayLoop?.stop();
  swayLoop = null;
}

// A sine sampled into a piecewise-linear interpolation, so the native driver can run it.
const swaySteps = Array.from({ length: SWAY_STEPS + 1 }, (_, index) => index / SWAY_STEPS);
const tilt = sway.interpolate({
  inputRange: swaySteps,
  outputRange: swaySteps.map((step) => `${(Math.sin(step * 2 * Math.PI) * SWAY_DEGREES).toFixed(2)}deg`),
});

function SwayingBot({ size, color }: { size: number; color: string }) {
  useEffect(() => {
    acquireSway();
    return releaseSway;
  }, []);
  return (
    <Animated.View style={{ transform: [{ rotate: tilt }] }}>
      <Icon name="Bot" size={size} color={color} />
    </Animated.View>
  );
}

/** A robot beside the title of a bot's row: swaying while the bot works, still otherwise. */
export const BotBadge = memo(function BotBadge({
  working,
  theme,
  size,
}: {
  working: boolean;
  theme: PluginTheme;
  size: number;
}) {
  const t = useT();
  return (
    <View accessibilityLabel={t("a11y.bot")} style={{ flexShrink: 0, alignItems: "center", justifyContent: "center" }}>
      {working ? (
        <SwayingBot size={size} color={theme.colors.accent} />
      ) : (
        <Icon name="Bot" size={size} color={theme.colors.foregroundMuted} />
      )}
    </View>
  );
});

/**
 * Whether a workspace is a bot's chat: its top-level agent (not a sub-agent) is run by a bot. Null for
 * other workspaces; otherwise whether any of those bot agents is working.
 */
export function useWorkspaceBot(reference: WorkspaceRef): { working: boolean } | null {
  const hosts = useMemo(() => [reference.hostId], [reference.hostId]);
  const isBot = useMemo(
    () => (agent: PluginAgentSnapshot) =>
      agent.workspace.key === reference.key && agent.parentAgentId === null && isBotAgent(agent),
    [reference.key],
  );
  const isWorkingBot = useMemo(() => (agent: PluginAgentSnapshot) => isBot(agent) && isWorking(agent), [isBot]);
  const bots = useAgents({ hosts, where: isBot }).length;
  const working = useAgents({ hosts, where: isWorkingBot }).length;
  return bots > 0 ? { working: working > 0 } : null;
}

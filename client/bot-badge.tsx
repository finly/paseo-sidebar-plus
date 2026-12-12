import type { PluginAgentSnapshot, PluginTheme } from "@getpaseo/plugin";
import type { WorkspaceRef } from "@getpaseo/plugin/client";
import { useAgents } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { memo, type ReactNode, useEffect, useMemo } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { BotAvatarView, useBotAvatar } from "./bot-avatar";
import { useT } from "./i18n";
import { isDarkTheme } from "./view-options";

/** Label the paseo-bots plugin puts on the agents it runs; the value is the bot id. */
export const BOT_LABEL = "paseo-bots.bot";

const SWAY_DEGREES = 8;
const SWAY_PERIOD_MS = 1600;
const SWAY_STEPS = 16;

/** The id of the bot that runs the agent, or null for other agents. Older hosts may send snapshots without labels. */
export function botIdOf(agent: PluginAgentSnapshot): string | null {
  return agent.labels?.[BOT_LABEL] || null;
}

/** Whether the agent is run by a bot. */
export function isBotAgent(agent: PluginAgentSnapshot): boolean {
  return botIdOf(agent) !== null;
}

/** Groups bot agents by the bot that runs them. */
const byBot = (agent: PluginAgentSnapshot) => botIdOf(agent) ?? "";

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

/**
 * Sways its children while `active`. Always mounted, so the mark inside (an avatar image or a sprite of views)
 * is not unmounted, reloaded and flickering when the bot starts or stops working.
 */
function Sway({ active, children }: { active: boolean; children: ReactNode }) {
  useEffect(() => {
    if (!active) return;
    acquireSway();
    return releaseSway;
  }, [active]);
  return <Animated.View style={{ transform: [{ rotate: active ? tilt : "0deg" }] }}>{children}</Animated.View>;
}

/** The avatar is a little larger than the text, as a project icon is, so its face stays readable. */
const AVATAR_EXTRA = 2;

/**
 * A bot's mark beside the title of its row, swaying while the bot works and still otherwise: the bot's own
 * avatar from paseo-bots when the host knows it, else a robot (muted when idle, accent while working).
 */
export const BotBadge = memo(function BotBadge({
  botId,
  working,
  theme,
  size,
}: {
  botId: string | null;
  working: boolean;
  theme: PluginTheme;
  size: number;
}) {
  const t = useT();
  const avatar = useBotAvatar(botId);
  const mark = avatar ? (
    <BotAvatarView avatar={avatar} size={size + AVATAR_EXTRA} dark={isDarkTheme(theme)} />
  ) : (
    <Icon name="Bot" size={size} color={working ? theme.colors.accent : theme.colors.foregroundMuted} />
  );
  return (
    <View accessibilityLabel={t("a11y.bot")} style={{ flexShrink: 0, alignItems: "center", justifyContent: "center" }}>
      <Sway active={working}>{mark}</Sway>
    </View>
  );
});

/**
 * Whether a workspace is a bot's chat: its top-level agent (not a sub-agent) is run by a bot. Null for
 * other workspaces; otherwise which bot it is and whether any of those bot agents is working.
 */
export function useWorkspaceBot(reference: WorkspaceRef): { botId: string; working: boolean } | null {
  const hosts = useMemo(() => [reference.hostId], [reference.hostId]);
  const isBot = useMemo(
    () => (agent: PluginAgentSnapshot) =>
      agent.workspace.key === reference.key && agent.parentAgentId === null && isBotAgent(agent),
    [reference.key],
  );
  const isWorkingBot = useMemo(() => (agent: PluginAgentSnapshot) => isBot(agent) && isWorking(agent), [isBot]);
  // Grouped by bot id, so the groups' keys name the bots without reading each agent.
  const bots = useAgents({ hosts, where: isBot, groupBy: byBot });
  const working = useAgents({ hosts, where: isWorkingBot, groupBy: byBot });
  // The working bot's avatar when one works, else the first bot's.
  const shown = working[0] ?? bots[0];
  return shown ? { botId: shown.key, working: working.length > 0 } : null;
}

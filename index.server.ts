import type { PluginServerContext } from "@getpaseo/plugin/server";
import { botAvatars } from "./server/bot-avatars";
import { projectIcon } from "./server/project-icon";
import { appearanceSettings } from "./shared/appearance";
import { botAvatarsRpc } from "./shared/bot-avatars";
import { displaySettings } from "./shared/display-settings";
import { groupsSettings } from "./shared/groups";
import { pinnedOrderSettings } from "./shared/pinned-order";
import { projectIconRpc } from "./shared/project-icon";
import { workspaceOrderSettings } from "./shared/workspace-order";

export default function contribute(server: PluginServerContext) {
  server.registerSettings(groupsSettings);
  server.registerSettings(appearanceSettings);
  server.registerSettings(displaySettings);
  server.registerSettings(workspaceOrderSettings);
  server.registerSettings(pinnedOrderSettings);
  server.handle(projectIconRpc, projectIcon);
  server.handle(botAvatarsRpc, botAvatars);
  return () => {};
}

import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { RpcOutput } from "@getpaseo/plugin";
import type { BotAvatar, botAvatarsRpc } from "../shared/bot-avatars";

/**
 * paseo-bots keeps its bots in its host-scoped "bots" settings, which Paseo stores as
 * `{ version, values: { bots: [...] } }` under its home folder. The file is only read, never written,
 * and only each bot's id and avatar leave this module: no code of paseo-bots is loaded, so Sidebar+
 * works the same with paseo-bots missing, older or newer (an unknown layout yields no avatars).
 */
const SETTINGS_FILE = ["plugin-settings", "paseo-bots", "bots.json"];
/** Larger pictures (a data: URI pasted as the bot's image) fall back to the generated face. */
const MAX_IMAGE_URL = 64 * 1024;

type Bots = RpcOutput<typeof botAvatarsRpc>["bots"];

let cached: { path: string; mtimeMs: number; size: number; bots: Bots } | null = null;

/**
 * This host's file only. Plugin RPCs reach the host whose Sidebar+ draws the sidebar, so a bot whose settings
 * live only on another host is not listed and its rows show the robot. That is accepted: bot ids are UUIDs, so
 * avatars of different hosts never get mixed up, and a bot stored here but running elsewhere still has its avatar.
 */
function settingsPath(): string {
  return join(process.env.PASEO_HOME ?? join(homedir(), ".paseo"), ...SETTINGS_FILE);
}

function avatarOf(raw: unknown): BotAvatar | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.seed !== "string") return null;
  const style = value.style === "pixel" || value.style === "modern" || value.style === "orbital" ? value.style : null;
  const palette = Number.isSafeInteger(value.palette) ? (value.palette as number) : null;
  const shape = value.shape === "rounded" || value.shape === "square" ? value.shape : "circle";
  const image = value.imageUrl;
  const imageUrl =
    typeof image === "string" && image.length <= MAX_IMAGE_URL && /^(https?:\/\/|data:image\/)/i.test(image) ? image : null;
  return { seed: value.seed, style, palette, shape, imageUrl };
}

/** The bots in paseo-bots' settings document; an unreadable or unexpected document has none. */
function botsOf(document: unknown): Bots {
  const values = (document as { values?: { bots?: unknown } } | null)?.values;
  if (!Array.isArray(values?.bots)) return [];
  const bots: Bots = [];
  for (const raw of values.bots as unknown[]) {
    const id = (raw as { id?: unknown } | null)?.id;
    const avatar = avatarOf((raw as { avatar?: unknown } | null)?.avatar);
    if (typeof id === "string" && avatar) bots.push({ id, avatar });
  }
  return bots;
}

export async function botAvatars(): Promise<RpcOutput<typeof botAvatarsRpc>> {
  const path = settingsPath();
  const file = await stat(path).catch(() => null);
  if (!file?.isFile()) return { bots: [] };
  if (cached?.path === path && cached.mtimeMs === file.mtimeMs && cached.size === file.size) return { bots: cached.bots };
  // A failed read or parse (say, caught mid-write) is not cached: the next call reads the file again.
  let document: unknown;
  try {
    document = JSON.parse(await readFile(path, "utf8"));
  } catch {
    return { bots: [] };
  }
  const bots = botsOf(document);
  cached = { path, mtimeMs: file.mtimeMs, size: file.size, bots };
  return { bots };
}

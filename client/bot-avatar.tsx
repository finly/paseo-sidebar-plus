import { useRpc } from "@getpaseo/plugin/client";
import { memo, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Image, Platform, View } from "react-native";
import { type BotAvatar, botAvatarsRpc } from "../shared/bot-avatars";
import { avatarStyle, pixelAvatar, pixelSpriteDataUri, smoothAvatar, SPRITE_SIZE } from "./bot-avatar-art";

/** How long a fetched list stays fresh: an avatar edited in paseo-bots shows up after at most this long. */
const FRESH_MS = 60_000;

// The avatars from the server, shared by every row. One call serves the whole sidebar; a row that mounts
// after the list went stale asks again. A failed call (no server handler on an older Sidebar+, a broken
// file) keeps what was known, so rows show the robot until a later call succeeds.
let avatars = new Map<string, BotAvatar>();
let fetchedAt = -Infinity;
let pending = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function refresh(list: (input: Record<string, never>) => Promise<{ bots: { id: string; avatar: BotAvatar }[] }>) {
  if (pending || Date.now() - fetchedAt < FRESH_MS) return;
  pending = true;
  list({}).then(
    ({ bots }) => {
      avatars = new Map(bots.map((bot) => [bot.id, bot.avatar]));
      fetchedAt = Date.now();
      pending = false;
      for (const listener of listeners) listener();
    },
    () => {
      fetchedAt = Date.now();
      pending = false;
    },
  );
}

/** The avatar of the bot `botId`, or null: not known (yet) to the host Sidebar+ runs on. */
export function useBotAvatar(botId: string | null): BotAvatar | null {
  const list = useRpc(botAvatarsRpc);
  const known = useSyncExternalStore(subscribe, () => avatars);
  useEffect(() => {
    if (botId) refresh(list);
  }, [botId, list]);
  return botId ? (known.get(botId) ?? null) : null;
}

function radiusFor(shape: BotAvatar["shape"], size: number): number {
  return shape === "square" ? size * 0.12 : shape === "rounded" ? size * 0.28 : size / 2;
}

/** React Native's Image draws SVG data only on web. */
function drawable(url: string): boolean {
  return Platform.OS === "web" || !/^data:image\/svg/i.test(url);
}

/**
 * A bot's avatar as paseo-bots draws it (after its client/Avatar.tsx, MIT): the bot's picture, or the face
 * generated from its seed, style and palette. A picture that fails to load falls back to the generated face.
 */
export const BotAvatarView = memo(function BotAvatarView({ avatar, size, dark }: { avatar: BotAvatar; size: number; dark: boolean }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const radius = radiusFor(avatar.shape, size);
  const image = avatar.imageUrl && avatar.imageUrl !== failedImage && drawable(avatar.imageUrl) ? avatar.imageUrl : null;
  if (image) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        source={{ uri: image }}
        onError={() => setFailedImage(image)}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  return <GeneratedAvatar avatar={avatar} size={size} radius={radius} dark={dark} />;
});

function GeneratedAvatar({ avatar, size, radius, dark }: { avatar: BotAvatar; size: number; radius: number; dark: boolean }) {
  const style = avatarStyle(avatar.style ?? undefined);
  const drawing = useMemo(
    () =>
      style === "pixel"
        ? { kind: "pixel" as const, ...pixelAvatar(avatar.seed, avatar.palette, { dark }) }
        : { kind: "smooth" as const, ...smoothAvatar(avatar.seed, style, avatar.palette, dark) },
    [avatar.seed, avatar.palette, style, dark],
  );
  // Rows are small, so the sprite fills its frame and each of its pixels stays about one point.
  const uri = useMemo(
    () => (drawing.kind === "pixel" && Platform.OS === "web" ? pixelSpriteDataUri(drawing, size, radius, SPRITE_SIZE, false) : null),
    [drawing, size, radius],
  );
  if (uri) return <Image accessibilityIgnoresInvertColors source={{ uri }} style={{ width: size, height: size, borderRadius: radius }} />;
  const frame = { width: size, height: size, borderRadius: radius, backgroundColor: drawing.background, overflow: "hidden" as const };
  if (drawing.kind === "smooth") {
    return (
      <View style={frame}>
        {drawing.layers.map((layer, index) => (
          <View
            key={index}
            style={{
              position: "absolute",
              left: (layer.x * size) / 100,
              top: (layer.y * size) / 100,
              width: (layer.width * size) / 100,
              height: (layer.height * size) / 100,
              borderRadius: (layer.radius * size) / 100,
              backgroundColor: layer.color,
              opacity: layer.opacity ?? 1,
              transform: [{ rotate: `${layer.rotation ?? 0}deg` }],
            }}
          />
        ))}
      </View>
    );
  }
  const pixel = size / SPRITE_SIZE;
  return (
    <View style={frame}>
      {drawing.rows.map((runs, y) =>
        runs.map((run) =>
          run.color ? (
            <View
              key={`${y}-${run.x}`}
              style={{
                position: "absolute",
                left: run.x * pixel,
                top: y * pixel,
                // Overlap by a hair so fractional pixel sizes leave no seams.
                width: run.width * pixel + 0.3,
                height: pixel + 0.3,
                backgroundColor: run.color,
              }}
            />
          ) : null,
        ),
      )}
    </View>
  );
}

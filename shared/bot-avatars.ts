import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

/** How a bot of the paseo-bots plugin looks: the fields of its `avatar` setting that draw it. */
export const BotAvatarSchema = z.object({
  /** Seed of the generated face. */
  seed: z.string(),
  /** Null on bots made before styles existed, which keep the pixel-art face. */
  style: z.enum(["pixel", "modern", "orbital"]).nullable(),
  /** Palette picked for the generated face; null lets the seed pick. */
  palette: z.number().int().nullable(),
  shape: z.enum(["circle", "rounded", "square"]),
  /** An http(s) or data: image shown instead of the generated face. */
  imageUrl: z.string().nullable(),
});
export type BotAvatar = z.infer<typeof BotAvatarSchema>;

/**
 * The avatars of the bots this host's paseo-bots plugin stores, by bot id, read from its settings file.
 * Empty when paseo-bots is not installed or has no bots; nothing else of a bot is returned.
 */
export const botAvatarsRpc = defineRpc({
  name: "bot-avatars.list",
  input: z.object({}),
  output: z.object({ bots: z.array(z.object({ id: z.string(), avatar: BotAvatarSchema })) }),
});

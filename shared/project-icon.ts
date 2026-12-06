import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

/**
 * Paseo's own icon for a project (uploaded in Paseo's project settings, or detected in the project folder),
 * as a data URI, or null when the project has none.
 * `rootPath` and `revision` are the project snapshot's `rootPath` and `iconRevision`.
 */
export const projectIconRpc = defineRpc({
  name: "project-icon.get",
  input: z.object({ projectId: z.string(), rootPath: z.string(), revision: z.string() }),
  output: z.object({ icon: z.string().nullable() }),
});

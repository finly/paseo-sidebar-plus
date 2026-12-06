import { createHash } from "node:crypto";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import type { RpcInput, RpcOutput } from "@getpaseo/plugin";
import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import type { projectIconRpc } from "../shared/project-icon";

/**
 * Plugins get no icon image from Paseo, only a revision that holds the SHA-256 of the icon Paseo shows.
 * So the files Paseo could have taken the icon from are read here, and only bytes with that hash are
 * returned: a file Paseo did not pick, or picks differently in a later version, yields no icon.
 * The project's folder and that hash are taken from Paseo's project list, never from the caller.
 */

/** File names Paseo detects as a project icon. */
const ICON_NAME =
  /^(favicon|favico|icon|app-icon|apple-touch-icon|android-chrome|safari-pinned-tab|mstile|logo)(-.*)?\.(svg|png|ico)$/;
/** Folders Paseo detects icons in, under the project root and under each `packages/*` and `apps/*` folder. */
const ICON_DIRS = ["public", "static", "priv/static", "assets", "images", "img"];
/** Paseo skips larger detected icons. */
const MAX_DETECTED_BYTES = 32 * 1024;
/** Image types Paseo reports. The hash covers the type, so the one that matches is the right one. */
const MIME_TYPES = ["image/svg+xml", "image/png", "image/x-icon", "image/jpeg", "image/gif", "image/webp"];

/** `bytes` as a data URI when they are the icon Paseo hashed to `hash`, else null. */
function matching(bytes: Buffer, hash: string): string | null {
  const data = bytes.toString("base64");
  for (const mimeType of MIME_TYPES) {
    if (createHash("sha256").update(mimeType).update("\0").update(data).digest("hex") === hash) {
      return `data:${mimeType};base64,${data}`;
    }
  }
  return null;
}

/** The PNG images inside an ICO file: Paseo shows one of them instead of the ICO. */
function pngFrames(bytes: Buffer): Buffer[] {
  if (bytes.length < 6 || bytes.readUInt16LE(0) !== 0 || bytes.readUInt16LE(2) !== 1) return [];
  const frames: Buffer[] = [];
  for (let entry = 6; entry + 16 <= bytes.length && frames.length < bytes.readUInt16LE(4); entry += 16) {
    const offset = bytes.readUInt32LE(entry + 12);
    frames.push(bytes.subarray(offset, offset + bytes.readUInt32LE(entry + 8)));
  }
  return frames;
}

/** Paths of the icon-named files in `dir` and up to `depth` folders below it. */
async function iconFiles(dir: string, depth: number): Promise<string[]> {
  const paths: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const path = join(dir, entry.name);
    if (ICON_NAME.test(entry.name)) paths.push(path);
    // Not a plain file: a folder, or a link that may lead to one, as Paseo follows links.
    else if (depth > 0 && !entry.isFile()) paths.push(...(await iconFiles(path, depth - 1)));
  }
  return paths;
}

/** The bytes of a detected icon file, or null: too large, not a file, or a link takes it out of the project `root`. */
async function iconBytes(path: string, root: string): Promise<Buffer | null> {
  try {
    const real = await realpath(path);
    if (!real.startsWith(root + sep)) return null;
    const file = await stat(real);
    return file.isFile() && file.size <= MAX_DETECTED_BYTES ? await readFile(real) : null;
  } catch {
    return null;
  }
}

/** The icon Paseo detected in the project folder. */
async function detectedIcon(rootPath: string, hash: string): Promise<string | null> {
  const root = await realpath(rootPath).catch(() => null);
  if (root === null) return null;
  const bases = [rootPath];
  for (const parent of ["packages", "apps"]) {
    for (const entry of await readdir(join(rootPath, parent), { withFileTypes: true }).catch(() => [])) {
      if (!entry.isFile()) bases.push(join(rootPath, parent, entry.name));
    }
  }
  for (const base of bases) {
    const paths = await iconFiles(base, 0);
    for (const dir of ICON_DIRS) paths.push(...(await iconFiles(join(base, dir), 2)));
    for (const path of paths) {
      const bytes = await iconBytes(path, root);
      for (const image of bytes ? [bytes, ...pngFrames(bytes)] : []) {
        const icon = matching(image, hash);
        if (icon) return icon;
      }
    }
  }
  return null;
}

/** The icon uploaded in Paseo's project settings, which Paseo keeps under its home folder. */
async function uploadedIcon(projectId: string, hash: string): Promise<string | null> {
  const home = process.env.PASEO_HOME ?? join(homedir(), ".paseo");
  const name = `${createHash("sha256").update(projectId).digest("hex")}.bin`;
  const bytes = await readFile(join(home, "projects", "icons", name)).catch(() => null);
  return bytes ? matching(bytes, hash) : null;
}

export async function projectIcon(
  { projectId, revision }: RpcInput<typeof projectIconRpc>,
  { paseo }: PluginHandlerContext,
): Promise<RpcOutput<typeof projectIconRpc>> {
  // The project must be in Paseo's project list and be the one the app asks about: `revision` is the
  // list's icon revision or, for an uploaded icon, its upload revision. No icon for anything else.
  const { projects } = await paseo.projects.list();
  const project = projects.find((item) => item.projectId === projectId);
  const known = project?.projectIconRevision === revision || project?.projectCustomIconRevision === revision;
  if (!project || !known) return { icon: null };
  const [source, hash] = (project.projectIconRevision ?? "").split(":");
  if (!hash) return { icon: null };
  if (source === "automatic") return { icon: await detectedIcon(project.projectRootPath, hash) };
  return { icon: source === "custom" ? await uploadedIcon(projectId, hash) : null };
}

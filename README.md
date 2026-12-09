# Sidebar+

**Your sidebar, organized. See every status at a glance.**

![Sidebar+ for Paseo: groups and subgroups, with status, pull requests, checks, diff stats, and services on every row](assets/00-thumbnail.png)

Sidebar+ puts your Paseo projects in groups and subgroups, and shows status, pull requests, checks, diff stats, and services on every workspace row.

https://github.com/user-attachments/assets/3d32fc54-c547-4ff6-aab1-5a94cf61741d

- **Remember the branch, but forgot the workspace?** Search by branch, project, label, or host.
- **Too many projects?** Put them in groups and subgroups with colors and icons.
- **Collapsed a project?** Its status dot still tells you when a workspace needs input.
- **PRs merged?** Select those workspaces and archive them together.

![Sidebar+ grouped by project, with Pinned, status, pull requests, checks, and services](assets/01-hero.png)

## Get started

Requires Paseo 0.16.0 or later on the daemon and the app.

1. Turn on **Enable plugins** in **Settings > Plugins**.
2. Install Sidebar+:

   ```bash
   paseo plugin add finly/sidebar-plus
   ```

   Or paste `finly/sidebar-plus` into **Settings > Plugins > Plugin source** and select **Install plugin**.

3. Choose **Sidebar+** in **Settings > Sidebar**.

You can switch back to the default sidebar in that same setting.

## Why Sidebar+

- **Stop clicking into workspaces.** PR state and checks sit right in the row.
- **Know what's running.** Services and ports, at a glance.
- **Set it up once.** Your layout follows you to every device.
- **Make it fit.** Move fields, shrink rows, or go roomy.

## Organize

- **Groups and subgroups**, one level deep, each with a color and an icon or emoji. New group is available in every grouping mode; creating one switches to Project so it is immediately visible.
- **Drag and drop** groups, subgroups, projects, and Pinned. Long-press on touch.
- **Order** workspaces by name, last activity, or creation date, or drag them into a manual order saved per project.
- **Caps** per section: show the newest few workspaces and hide ones untouched for a set number of days. The rest sit behind a Show more row.
- **Open top workspace**, optional: a click on a project name opens its top workspace.
- **Paseo project icons**, optional: project names show the icon Paseo uses for the project, uploaded in its project settings or found in the repository. Projects without one keep their Sidebar+ icon.
- **Pinned** section with its own color and icon.
- **Collapse** groups and projects. They show a count, plus a status dot when work needs attention or is running. Collapse all in the header folds or opens every section, and sections can start collapsed.

![Group editor with colors, icons, and an emoji](assets/03-group-editor.png)

![Collapsed groups and projects with counts and status dots](assets/02-collapsed.png)

## See at a glance

- **Status** for running, needs input, attention, done, and failed.
- **Pull request** number and state: open, draft, merged, or closed. Press it to open the PR.
- **Checks** as passed, pending, or failed count. Show them with text, as an icon only, or hide them.
- **Diff stats**, **running services** (with ports when available), **host**, and **labels**. The host field has Line 2, Line 3, and Off placements independently of project-level Show hosts.
- **Running agents** per workspace, sub-agents included, on by default. Press the count to list them and open one.
- **Last activity** time, on by default.
- **Row title** from the workspace title, name, or branch.
- **Background workspaces** stay hidden unless you turn them on.
- **Compact rows** that shrink to one line when there is nothing more to show.

![Grouped by status, with pull requests, checks, diff stats, and services on each row](assets/05-group-by-status.png)

## Find

- **Search** by title, branch, project, label, or host. The search field can be turned off.
- **Filters** by host, project, or label.
- **Jump to current** brings the open workspace back into view.
- **Jump to latest** brings the most recently active workspace into view.
- **Sticky headings** on web and desktop.
- **Group by** project or status. Press the header button to switch without opening preferences. Labels remain available for filtering and workspace fields, not as a grouping mode.

![Search matching across groups, with Jump to current](assets/06-search.png)

## Act

- **Workspace menu:** copy path or branch, rename, pin, labels, archive.
- **Group menu:** edit, new subgroup, move a subgroup to another group or make it top-level, collapse or expand all, delete.
- **Project:** start a workspace with the **+** button. Open its menu to move or style the project, copy its path, or archive workspaces.

![Workspace menu](assets/07-workspace-menu.png)

![Labels picker](assets/08-labels-picker.png)

## Bulk archive

- **Quick picks:** Done, PR merged, Idle > 7 days, All, None.
- **Unselected by default:** running, needs input, pinned, and currently open workspaces, and those with an open or draft PR. You can still pick them.
- **Live progress** with cancel and a failure summary.

![Bulk archive sheet](assets/09-bulk-archive.png)

## Multi-host

With projects on several hosts:

- **Aggregate hosts is off by default:** project headings stay separate per host. Turn it on to merge the same logical project across hosts using Paseo's persisted `projectKey`, never its display name. Duplicate registrations within one host keep placement identities.
- **Group by Host** creates one section per connected host while every workspace keeps its own host-aware ref for opening and actions.
- **Project headings show every associated host tag** when Show hosts is on, including all hosts on a merged project. The independent Host row field optionally shows a workspace's host on Line 2 or Line 3.

## Your language, your theme

- **9 languages:** English, Chinese (Simplified), Japanese, Korean, Spanish, French, Portuguese (Brazil), Russian, and Arabic.
- **Theme colors** match Paseo in light and dark.

## What syncs

- **Shared across devices:** groups and subgroups, project, workspace, and Pinned order, project and Pinned colors and icons, and display preferences.
- **Only on this device:** filters, and collapsed groups and projects.

## Settings

Press the **Group by** button in the header to switch between project and status grouping without opening preferences. Open **Display preferences** with the sliders button to choose a grouping directly, enable optional host aggregation, select row fields, adjust density, or filter by host, project, or label.

![Display preferences](assets/04-display-preferences.png)

## Development

```bash
npm install
npm run typecheck
paseo plugin install "$PWD" --id sidebar-plus
paseo plugin reload sidebar-plus
```

## License

[MIT](LICENSE)

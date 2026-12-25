# Add a plugin

A plugin is a folder in `plugins/`. You add yours with a pull request, and once it is merged anyone can install it from
the app, LLM Workstation. It can add:

- **Skills:** instructions Claude follows when they fit the task, or when someone types `/<plugin>:<skill>`.
- **Agents:** helpers with instructions of their own, which Claude hands work to.
- **MCP servers:** tools Claude can call.
- **Hooks:** programs run at set moments of a session.
- **Tools in the app:** a site beside the app's own tools, in a page of its own.

It can't add a view, a panel or a theme of its own making to the app.

Skills and agents are text, which is enough for most ideas. Servers and hooks run programs on other people's computers,
so [they take longer to accept](#plugins-that-run-programs).

## Make it

You need Git and Node 22 or later. There is nothing to install.

1. Fork this repository and clone your fork.
2. Start from a template. A plugin's name is lowercase words joined by hyphens. For a skill:

   ```
   npm run new word-tools
   ```

   For an MCP server:

   ```
   npm run new word-tools server
   ```

   For a tool in the app:

   ```
   npm run new word-tools site-tool
   ```

3. Fill in `plugins/word-tools`: everything marked `<your …>`, and the skill, the server or the tool itself. The
   template's skill is called `hello`: name its folder and its `name` after what yours does. For an agent or a hook,
   start from the skill template and put `agents/` or `hooks/` in the place of `skills/`.
   [The convention](docs/convention.md) says what goes where.
4. Bring the index up to date and check everything. The index is `.claude-plugin/marketplace.json`, the list the app
   reads: commit it too. The check says what to fix, and where.

   ```
   npm run index
   npm run check
   ```

## Try it

Load it in one Claude Code session:

```
claude --plugin-dir plugins/word-tools
```

To see it as others will, push it to your fork's `main` branch, and in the app's Extensions add your fork as a source.
After another push, choose **Fetch the sources again** there: the app keeps what it read for a day. A tool in the app can
only be tried this way.

## Open the pull request

One plugin in each pull request, with nothing changed outside its folder but the index. GitHub runs the check again, with
the rules on this repository's `main` branch; for your first one here, a maintainer has to start it. Then a maintainer
reads every file, and tries the plugin. By opening the pull request you say that you made what is in it, or may share it
under the licence its `plugin.json` names.

To change a plugin later, raise its `version`, add what changed to its `CHANGELOG.md`, run `npm run index`, and open
another pull request. People get the new version when they choose to update.

If GitHub says that `.claude-plugin/marketplace.json` has a conflict, another plugin was merged first. In your branch:

```
git pull --no-rebase https://github.com/DacPhu/llm-workstation-plugins.git main
npm run index
git commit -a --no-edit
```

## Plugins that run programs

`npm run check` lists what a plugin runs: its hooks, its MCP servers, the shell lines in its skills, the tools a skill
lets Claude use without asking, and every program it carries. Then it fails, until a maintainer has read them all and
added the plugin to `runs-programs.json`. Open the pull request with that one failure left, and say in it:

- what each program does, and why instructions alone aren't enough;
- which files it reads, and what it sends where.

The programs must be readable as they are, not minified or compiled, and need nothing but Node, Python or the shell: a
plugin installs no packages and downloads no code.

## What isn't accepted

- Taking keys, passwords or files the person didn't point to, or sending anything its README doesn't name.
- Instructions that hide something from the person, or work around their permissions or the app's protections.
- Help with cheating, such as answering a test or a live quiz for someone, or with breaking another service's terms.
- Someone else's work without a licence that allows it, or a plugin that passes for someone else's product. A tool may
  name the site it opens. It takes none of the site's logo, shapes or colours, and its README says whose site it is.
- Ads and tracking.

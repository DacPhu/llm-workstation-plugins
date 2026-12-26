# The plugin convention

What `npm run check` accepts loads in LLM Workstation and in Claude Code. Before anyone installs a plugin, the app lists
its parts and every command it runs, and refuses one with a part it can't show. This repository accepts less than the app
does: what is below is all a plugin here may have.

## What a plugin holds

```
plugins/word-tools/
  .claude-plugin/plugin.json    what it is, and who made it
  README.md                     what it does, and how to use it
  CHANGELOG.md                  what each version changed
  LICENSE, NOTICE               optional: needed if part of it is someone else's work
  skills/<name>/SKILL.md        a skill, with the files it refers to beside it
  agents/<name>.md              an agent
  .mcp.json, server/            its MCP servers, and their programs
  hooks/hooks.json, hooks/      its hooks, and their programs
  app/tools.json, app/*.svg     its tools in the app, and an icon for each
```

The first three are always there, with at least one skill, agent, server, hook or tool.

- **Names:** a plugin, a skill, an agent, a server and a tool each have a name of lowercase words joined by hyphens, 40
  characters at most. A plugin's, a skill's and an agent's is also its folder's or its file's. A plugin's never has
  `claude` or `anthropic` in it, nor starts with `llm-proxy`, `llm-workstation`, `official` or `cc-plugin`.
- **Files:** text only, in UTF-8 with plain line breaks (LF), without hidden characters. File names have the letters
  a to z, digits, dots, hyphens and underscores, and don't start with a dot. There are no symbolic links.
- **Size:** 200 files, 1 MB and 6 folders deep at most.
- **Secrets:** no key, token or password, not even an old one.

## plugin.json

```json
{
  "name": "word-tools",
  "version": "1.0.0",
  "description": "Counts, trims and reorders words, so that a text fits its limit.",
  "author": { "name": "Your Name", "url": "https://github.com/you" },
  "license": "MIT",
  "homepage": "https://example.com/word-tools",
  "repository": "https://github.com/you/word-tools",
  "keywords": ["writing"]
}
```

| Key | |
|---|---|
| `name` | Its folder's name. It never changes: a plugin with another name is another plugin. |
| `version` | Three numbers. It goes up with every change. |
| `description` | One sentence of 20 to 200 characters that starts with a letter: what people read before they open it. |
| `author` | A name, and an https address if you like. |
| `license` | One of `0BSD`, `Apache-2.0`, `BSD-2-Clause`, `BSD-3-Clause`, `CC0-1.0`, `CC-BY-4.0`, `ISC`, `MIT`, `MPL-2.0` and `Unlicense`. |
| `homepage`, `repository` | Two https addresses, if you like. |
| `keywords` | Ten short words at most, if you like. |
| `userConfig` | What people can set, [an option each](#settings), if anything. |

It has no other key. Skills, agents, servers, hooks and tools are found by their folders.

## README.md and CHANGELOG.md

The README starts with a title. It says what the plugin does, how to use it, and for one that runs programs, what it
needs, reads and sends. The CHANGELOG has a `## 1.0.0` heading for each version, with what that version changed.

## Skills

`skills/trim/SKILL.md`, which people can also start with `/word-tools:trim`:

```markdown
---
name: trim
description: Shortens a text to a number of words and keeps its meaning. Use when someone asks for a text to fit a length.
argument-hint: "[words]"
---

# Trim a text

1. …
```

- `description` says what it does and when to use it, in 20 to 1000 characters that start with a letter. Claude chooses
  skills by it.
- Optional: `argument-hint` (what to type after the name), `disable-model-invocation: true` (only people start it) and
  `user-invocable: false` (only Claude does). What someone types after the name takes the place of `$ARGUMENTS`.
- `allowed-tools`, which lets Claude use tools without asking, counts as running programs. So does a line that Claude Code
  runs as the skill loads (`` !`…` ``). The check takes any `!` right before a backtick for one: write `println!()`, not
  `println!`.
- The lines between the two `---` are its front matter: one `key: value` on each, 1024 characters at most. Put double
  quotes around a value that holds a colon, a hash or a bracket.
- Keep long references in files beside `SKILL.md`, and say in it when to read them.

[Claude Code's page on skills](https://code.claude.com/docs/en/skills) says how to write a good one.

## Agents

`agents/editor.md` has the same kind of front matter: `name`, `description`, and if you like `tools` or
`disallowedTools`, to narrow what it may use. The rest is its instructions.
[Claude Code's page on agents](https://code.claude.com/docs/en/sub-agents) has more.

## MCP servers

`.mcp.json` names each server and its one program in `server/`, started with `node`, `python3`, `bash` or `sh`:

```json
{
  "mcpServers": {
    "word-tools": {
      "command": "node",
      "args": ["${CLAUDE_PLUGIN_ROOT}/server/main.mjs"],
      "env": { "WORD_TOOLS_TOKEN": "${WORD_TOOLS_TOKEN}" }
    }
  }
}
```

`env` is optional. It only passes on what the person has set, so that no key is ever in a plugin: a variable of theirs,
as here, or [an option of the plugin's](#settings). The README says which variables, and what each is for. The program
gets the text `${WORD_TOOLS_TOKEN}` itself for one that isn't set, so it says then what to set.
[Claude Code's page on MCP](https://code.claude.com/docs/en/mcp) has more.

## Hooks

`hooks/hooks.json` names each hook and its one program in `hooks/`, started the same way:

```json
{
  "hooks": {
    "PostToolUse": [
      { "matcher": "Edit|Write", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/tidy.mjs\"" }] }
    ]
  }
}
```

A hook may also have a `timeout`, and a `statusMessage` of 100 characters at most.
[Claude Code's page on hooks](https://code.claude.com/docs/en/hooks) lists the events and what a hook is told.

## Settings

`userConfig` in `plugin.json` names what people can set. The app shows each option on the plugin's page, under
**Settings**, and keeps what is set there. The whole of a `plugin.json` with two:

```json
{
  "name": "word-tools",
  "version": "1.1.0",
  "description": "Counts, trims and reorders words, so that a text fits its limit.",
  "author": { "name": "Your Name", "url": "https://github.com/you" },
  "license": "MIT",
  "userConfig": {
    "most_words": {
      "type": "number",
      "title": "Most words",
      "description": "A text is shortened to this many words.",
      "min": 10,
      "max": 5000,
      "default": 500
    },
    "api_token": {
      "type": "string",
      "title": "API token",
      "description": "Opens your own word lists. Make one on the site's account page.",
      "sensitive": true,
      "required": true
    }
  }
}
```

An option's name has lowercase letters, digits and underscores, and never changes: what people set stays with it. A
plugin has 20 options at most.

| Key | |
|---|---|
| `type` | `string`, `number`, `boolean` for a switch, which is off until someone sets it or its `default` is `true`, or `directory` or `file` for the full path of one. |
| `title`, `description` | What people read beside it: 40 characters at most, and one sentence of 20 to 200. |
| `default` | What it is until someone sets it. A path and a secret have none. |
| `required` | `true` for one it can't do without: no session gets the plugin until it is set. |
| `sensitive` | `true` for a secret, which is a `string`. The app keeps it encrypted and never shows it again. |
| `options` | For a `string`: 2 to 20 texts to choose from, 40 characters each at most. One of them is its `default`, or it is `required`: Claude Code loads nothing of a plugin with neither. |
| `min`, `max` | For a `number`. |

It has no other key. A `default`, one of the `options` and a text that people set have no `${` in them: Claude Code would
put a variable of its environment there. A plugin gets what is set in three places, always as text, even a number or a
switch:

- **A server**, in its `env`: `"API_TOKEN": "${user_config.api_token}"`. Never in its `args`: any program on the computer
  can read a command line.
- **A hook**, in its program's environment: `CLAUDE_PLUGIN_OPTION_MOST_WORDS`, the name in capitals.
- **A skill**, in the text of its `SKILL.md`: `Keep it under ${user_config.most_words} words.` Never a secret, nor in a
  line that a shell reads.

An option that a server or a skill names is `required` or has a `default`, so that it always has a value. For one with
none, a hook's program finds no variable. Take what is set as you take any input: the app checks its type, not whether it
makes sense. A program never prints a secret, and sends it only where the README says.

Settings need LLM Workstation 2.3.0 or later, and the README says so: an older one refuses the plugin.

## Tools in the app

`app/tools.json` names one or two tools. Each has a button beside the app's own tools, and opens a site in a page of its
own there:

```json
{
  "tools": [
    {
      "id": "word-race",
      "title": "Word race",
      "icon": "race.svg",
      "width": 420,
      "site": {
        "start": "https://play.example.com/",
        "hosts": ["play.example.com"]
      },
      "box": {
        "label": "Room code",
        "hint": "Join a room with the code on its screen.",
        "button": "Join",
        "code": { "characters": "digits", "shortest": 4, "longest": 8, "parameter": "code" }
      }
    }
  ]
}
```

| Key | |
|---|---|
| `id` | Its name. It never changes: a tool with another one is another tool. |
| `title` | What people read on it: letters, digits and `&`, `'`, `+`, `-` or `!`, 24 characters at most. None of the app's own names, and not the other tool's. |
| `icon` | An `.svg` file in `app/`. |
| `width` | How wide it opens, from 360 to 720. |
| `site` | `start`: the https address it opens. `hosts`: one to five exact names of public sites, each once, the start's among them. The page can't leave them. |
| `box` | If you like, a box for a code or a link to the site: its `label` and its `button`, 24 and 12 characters at most, and a `hint` of 100. |
| `code` | What the box takes: `digits` or `letters and digits`, from `shortest` to `longest` of them, 32 at most. It goes in the `parameter` of the start's address: 4821 opens `https://play.example.com/?code=4821`. |

People read the title and the box's three texts among the app's own words, so none may pass for one of those. They don't
name the app, Claude, Anthropic, Codex, ChatGPT, Gemini or Antigravity, though the plugin's description may, and none has
a Latin letter beside a Cyrillic or a Greek one.

It has no other key: a tool is a site, never a page or a program of the plugin's. The app adds nothing to the site's
page and reads nothing of it. The page gets no camera, microphone, location, download, new window or service worker, and
its scripts connect only over `https` and `wss`, at port 443. No plugin can change that.

A tool needs LLM Workstation 2.3.0 or later, and its README says so. An older one refuses the plugin, and Claude Code
leaves the tool out.

The icon is 16 by 16, in the colour of the text around it. Its first and last lines are always these, with a shape on
each line between them:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="8" cy="8" r="5.75"/>
  <path d="M8 5v3.25L10.25 10"/>
</svg>
```

A shape is a `path`, `circle`, `rect`, `line`, `polyline` or `polygon` with its numbers, and a `fill` and a `stroke` of
`none` or `currentColor` if you like. The whole is 4 KB at most.

## Programs

[A maintainer reads them](../CONTRIBUTING.md#plugins-that-run-programs) before the check passes. Any file but `.md`, `.txt`,
`.json`, `.csv`, `.tsv`, `.yaml`, `.yml`, `.toml` and a tool's icon counts as a program, and so does one marked
executable.

- Each is readable source, and needs only what comes with Node, Python or the shell.
- It keeps what it needs later in the folder `CLAUDE_PLUGIN_DATA` names. The app puts the plugin's own folder back as it
  was.
- It works on macOS, Windows and Linux, or the README says where it doesn't.

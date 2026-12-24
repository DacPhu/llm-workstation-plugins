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
```

The first three are always there, with at least one skill, agent, server or hook.

- **Names:** a plugin, a skill, an agent and a server each have a name of lowercase words joined by hyphens, 40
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

It has no other key. Skills, agents, servers and hooks are found by their folders.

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

`env` is optional. It only passes on variables the person has set, so that no key is ever in a plugin; the README says
which ones, and what each is for. The program gets the text `${WORD_TOOLS_TOKEN}` itself for one that isn't set, so it
says then what to set. [Claude Code's page on MCP](https://code.claude.com/docs/en/mcp) has more.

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

## Programs

[A maintainer reads them](../CONTRIBUTING.md#plugins-that-run-programs) before the check passes. Any file but `.md`, `.txt`,
`.json`, `.csv`, `.tsv`, `.yaml`, `.yml` and `.toml` counts as a program, and so does one marked executable.

- Each is readable source, and needs only what comes with Node, Python or the shell.
- It keeps what it needs later in the folder `CLAUDE_PLUGIN_DATA` names. The app puts the plugin's own folder back as it
  was.
- It works on macOS, Windows and Linux, or the README says where it doesn't.

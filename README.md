# LLM Workstation plugins

Plugins for LLM Workstation, a desktop app for working with coding agents such as Claude Code. The people who use it make
them, and a maintainer reads each one before it is added.

## Install a plugin

1. In LLM Workstation, open **Extensions**: ⇧⌘X on macOS, Ctrl+Shift+X on Windows and Linux.
2. Under **Browse**, choose **Add a source** (the plus), type `DacPhu/llm-workstation-plugins` and press Enter.
3. Search for a plugin by its name, and open it. The names are the folders in [`plugins`](plugins). The app lists what
   the plugin adds and what it runs on your computer. If you agree, choose **Install**.

It loads in the sessions you start from then on: Cowork tasks that use Claude Code, and `llm-cli` on macOS and Linux.
Cowork tasks in Plan leave out a plugin that runs programs. A tool in the app has its button at once. To turn a plugin
off, update it, remove it or change its settings, look under **Installed**.

The same plugins work in Claude Code without the app, except for tools in the app:

```
/plugin marketplace add DacPhu/llm-workstation-plugins
/plugin install <name>@llm-workstation-plugins
```

## Add yours

[CONTRIBUTING.md](CONTRIBUTING.md) goes from a template to a pull request, and [the convention](docs/convention.md)
says what a plugin may hold. A skill, an agent or a tool in the app needs no program.

## Something wrong?

[Open an issue](https://github.com/DacPhu/llm-workstation-plugins/issues/new/choose). If a plugin does something unsafe,
[report it in private](SECURITY.md) instead.

Each plugin has its own licence, named in its `plugin.json`. Everything else here is under the [MIT licence](LICENSE).

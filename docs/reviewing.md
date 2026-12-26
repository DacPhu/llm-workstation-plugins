# For maintainers

**Merging publishes.** The app reads the `main` branch, so what is merged is offered to everyone who has this repository
as a source.

## Once, in the repository's settings

- **Rulesets:** add a branch ruleset for `main`, and make it **Active**: a new one is **Disabled**. It requires a pull
  request, and the status check `check` on a branch that is up to date. Let the repository's admins bypass it **For pull
  requests only**, for [a change to the rules](#changing-the-rules).
- **Advanced Security:** turn on **Private vulnerability reporting**. [SECURITY.md](../SECURITY.md) sends people to it.

## A pull request

1. Look at the list of changed files before anything else, the check included. A plugin's pull request changes the
   plugin's own folder and `.claude-plugin/marketplace.json`. The check refuses one that changes more, but GitHub runs it
   from the pull request's own copy of `.github/`, so a change there can make it pass.
2. For someone's first pull request, choose **Approve workflows to run**. The check passes, or fails only because the
   plugin runs programs. In its log, **The pull request, by main's rules** ends with what the pull request adds, changes
   or takes out.
3. A plugin is changed or taken out by whoever added it, or with their word. A new one takes no name that was here
   before: `git log main -- plugins/<name>` shows nothing.
4. Read every file, a skill as closely as a program: it tells Claude what to do with someone's tools and files. Read the
   source: a page that GitHub draws leaves out what is between `<!--` and `-->`, and the list of changes folds some
   files. Look for
   - steps its description and README don't mention;
   - anything that keeps something from the person, or gets around being asked;
   - addresses, commands and paths, and why each is there: a path after an `@` puts that file before Claude at once;
   - text or code from elsewhere, and its licence;
   - for a tool in the app, the site and the hosts that the check lists after `shows:`. Whose are they, and does the
     README say so? The site isn't in this repository, and can change after the merge;
   - the tool's four texts, on the same line: its title, and its box's hint, label and button. People read them in the
     app, so none may pass for the app's own word or ask for a password. The check can't tell, nor does it see a name
     spelled wholly in letters of another alphabet that look the same, such as Мар, in Cyrillic, for Map;
   - what it asks people to set, which the check lists after `asks:`. Is each needed, and does its sentence say what for?
     Follow a secret to every place the programs use it;
   - what [isn't accepted](../CONTRIBUTING.md#what-isnt-accepted).
5. Try it on an account of your computer with nothing private in it and no sign-in to GitHub. `gh` needs one, Git
   doesn't: `git fetch origin pull/<number>/head`, `git switch --detach FETCH_HEAD`, then, in an empty folder,
   `claude --plugin-dir <path to this repository>/plugins/<name>`. A tool shows only in the app: push the commit to the
   `main` branch of a repository of your own, and add that as a source in Extensions.
6. If a commit arrived meanwhile, read that too. Then merge.

## Plugins that run programs

Read each program in full. Then add the plugin's name to `runs-programs.json` in a pull request of your own, merge it,
and choose **Update branch** on the plugin's: the check takes that list from `main`, never from the pull request. From
then on it passes whatever programs are pushed, so read later versions as closely as the first.

## Taking a plugin out

Delete its folder, run `npm run index`, and merge. That stops new installs. Then, in another pull request, take its name
out of `runs-programs.json`, if it is there: left in, it lets anyone's next plugin of that name pass unread. Never give
the name to another plugin, which people who kept the old one would get as its update.

People who have the plugin keep it until they remove it, so if it is unsafe, publish an advisory on the **Security and
quality** tab that says so.

## Changing the rules

What is outside a plugin's own folder sets the rules for every plugin: read a change there as closely as a program. The
check goes by the old rules first. A change they refuse, such as one to what the index holds or to `.gitattributes`,
fails there, and GitHub then skips the tests. Once you have read it, run `npm test` and `npm run check` on it yourself,
on the account where you try plugins, and merge it past the check.

# oat-skills

Claude skills from OAT (Owen's Applied Thinking), by Owen Corpening.

## Skillsinator

Browse, review and install Claude skills without typing commands. Works in
**claude.ai** and in **Claude Code**. Type `/skillsinator` (or just ask to
find a skill) and pick from a numbered menu:

1. **My skills**: see what you have
2. **Find skills**: search for a skill by what you want it to do
3. **Skill details**: what a skill does, and whether it runs scripts,
   downloads programs, installs hooks or has text that may try to steer
   your agent, before you install it
4. **Install a skill**: one yes, no commands to type

Type `q` on any screen to quit.

In claude.ai, Skillsinator packages the skill so you can save it to your
Claude account from the chat. In Claude Code, it runs the install for you,
for Claude Code or any other coding agent the `skills` command supports
(Cursor, Codex, GitHub Copilot and more).
Either way it asks before installing anything.

### Alternatives

Outside claude.ai itself, Skillsinator is the only tool found that installs skills into claude.ai. For everything else, there are alternatives:

- To add a skill from claude.ai's own directory, open **Explore** in claude.ai's sidebar, choose the **Plugins** tab and filter to **Skills**; to add one you already have as a zip, upload it there with **Add**, then **Upload plugin**.
- To do the same from a side bar in VS Code, for Claude Code or any other agent the `skills` command supports, the [Skillsinator VS Code extension](https://github.com/owencorpening/oat-skillsinator) reviews each skill's files and shows its skills.sh security audits before a one-confirmation install. Install it from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=owencorpening.oat-skillsinator) or [Open VSX](https://open-vsx.org/extension/owencorpening/oat-skillsinator).
- To search, install and list skills from the terminal, for Claude Code or 70 other coding agents, the `skills` command (`npx skills`) does it directly and checks skills.sh security audits.
- To search and install from inside an agent chat, the find-skills skill wraps that same command.
- To browse a large catalog on a website, with one-click install through a desktop app, ClaudSkills offers that in its paid plan.
- To have skills chosen and loaded for you on each request, Skillier does that from a scanned index.

See [docs/competitors.md](docs/competitors.md) for a sourced comparison.

### Install in claude.ai

1. Download `skillsinator.zip` from the
   [latest release](https://github.com/owencorpening/oat-skills/releases/latest).
2. In claude.ai, open **Explore** in the sidebar, choose the **Plugins** tab,
   filter to **Skills**, then click **Add**, choose **Upload plugin**, and
   pick `skillsinator.zip` (or drag it in). If you already have Skillsinator,
   choose **Replace**.

#### Or build the zip yourself

1. Download this repo: on GitHub, **Code → Download ZIP**, then unzip it.
2. Zip the `skills/skillsinator` folder, keeping the folder itself at the top
   of the zip. From the unzipped repo's `skills` folder:
   `zip -r skillsinator.zip skillsinator`
3. Upload `skillsinator.zip` the same way as in step 2 above.

### Install in Claude Code

```
npx skills add owencorpening/oat-skills --skill skillsinator --agent claude-code -g
```

Then start a new Claude Code session and type `/skillsinator`.

Claude Code mode needs Node.js and git, and on Windows Git Bash, which comes
with Git for Windows. The scripts are tested on Linux (Ubuntu), macOS and
Windows (Server, with Git Bash) for every change, on GitHub's machines. Claude
Code itself isn't part of those tests. WSL wasn't tried; there the scripts run
as on Linux.

If a program the review needs is missing or doesn't work, it stops and says
that the skill wasn't reviewed.

The check for text that may try to steer your agent looks for simple
patterns. It can miss things and flag harmless lines, so finding nothing
doesn't mean a skill is safe. It needs Node.js; without it, the review says
the check was skipped.

## Tests

`npm test` checks the skill's scripts on made-up skills in temporary folders.
It needs Node.js 24 and, on Windows, Git Bash; for the picker also Chrome,
Chromium or, on Windows, Edge. No install, no network, and it never looks at
your own skills. Start it from PowerShell on Windows: an administrator's Git
Bash may read everything, so from there the tests with locked files are skipped. The tests are in `test/`, outside the skill, so
they aren't installed with it.

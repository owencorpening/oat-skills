# Skillsinator and its alternatives

## Summary

**The Skillsinator skill is the only tool found, outside claude.ai itself, that installs skills into claude.ai.** None of the other tools here, and none of the about 90 VS Code extensions for agent skills, says it can; the one exception is Skillsinator's own VS Code extension, which from 0.2.0 packages a reviewed skill as a zip for you to upload in claude.ai. claude.ai has its own directory to browse and add skills, and you can upload a zipped skill by hand; Skillsinator brings any public skill from GitHub into claude.ai from a chat, after reviewing it. It also reads a skill's own files before install and says whether it runs scripts, downloads programs or installs hooks, which few rivals offer. Everything else it does, other tools also do.

The everyday alternative is the `skills` command itself (`npx skills`): it searches the skills.sh directory, lists and removes installed skills, and checks skills.sh security audits before installing, for Claude Code and over 70 other coding agents. Its companion skill, find-skills, puts the search and install inside an agent chat, judging skills by install count, author and GitHub stars. ClaudSkills is a large catalog website whose paid plan adds a quality score and one-click install through a Mac or Windows desktop app. Skillier skips browsing altogether: one skill picks the best few skills from a scanned index of about 4,000 and loads them for each request. Skillsinator wins on claude.ai: it is the only one of these that says it can put a skill into a claude.ai account, packaging it from a chat so it can be saved there. It also reads a skill's own files before installing and says whether it runs scripts, downloads programs or installs hooks. It shows the skills.sh security audits before asking to install; the `skills` command, when an agent runs it, warns only while it is already installing. And it is free with no account. It loses on track record: it is new, it runs only inside Claude, and in Claude Code it runs the same `skills` command underneath, so there it mostly adds a menu and a file review on top. From Claude Code it can install for the same agents that command supports. Its VS Code extension does the same from a side bar, for any of those agents, with the same file review and security audits, but it is one of about 90 VS Code extensions for agent skills, several with the same features and far more users (see below).

## Feature comparison

| Feature | Skillsinator skill [1] | Skillsinator VS Code extension [2] | `skills` command [3] | find-skills [4] | ClaudSkills [5] | Skillier [6] | claude.ai's own directory [8] |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Price | Free | Free | Free | Free | Free to browse; Pro $79 a year or $9 a month; Lifetime $149 | Free to start; open-source Lite version | Included in every claude.ai plan |
| What it is | A skill | A VS Code extension, on the Visual Studio Marketplace and Open VSX since 2026-12-16 | A terminal command | A skill | A website, plus a Mac and Windows desktop app with Pro | A skill | Built into claude.ai: a directory of skills, connectors and plugins, plus manual upload of a zipped skill |
| Works in claude.ai | Yes: packages the skill so you can save it to your Claude account from a chat | Partly, from 0.2.0: **Package for claude.ai** saves a reviewed skill as a zip for you to upload in claude.ai | No: claude.ai isn't among its supported agents | No: installs with the `skills` command | Not stated | Not stated; its page lists "Claude" without saying which product | Yes: **Explore** in the sidebar, **Plugins** tab, filter to **Skills**, then **Add**, then **Upload plugin**, which also takes a skill zip; plugins can also come from a marketplace in a GitHub repository |
| Works in Claude Code | Yes | Installs for Claude Code by default; runs in VS Code, not inside Claude Code | Yes | Yes | Yes | Yes | Not stated on these pages |
| Other agents | From Claude Code, installs for any agent the `skills` command supports; runs only inside Claude | Installs for any agent the `skills` command supports, chosen from a list and kept in a setting | Over 70, such as Codex, Cursor and OpenCode | Same as the `skills` command | Not stated | Cursor, Windsurf, Cline, OpenClaw and more | No |
| Finding skills | Search by what you want it to do: `skills find` in Claude Code, web search in claude.ai | Searches skills.sh as you type, with install counts | `skills find`, by keyword or GitHub owner | skills.sh leaderboard, then `skills find` | Its own catalog of 219,083+ skills; search for registered members | Picks 3 to 5 skills for each request automatically | Browse the directory; which skills it holds (Anthropic, partners or any public skill) is not stated |
| Lists installed skills | Yes | Yes, for every agent, in a side-bar view grouped by scope and source repo, with the agents that read each skill | Yes, `skills list` | No | Not stated | Not stated | Yes, in your skills list |
| Safety check before installing | Reads the skill's files and flags scripts, program downloads, hooks and lines that may try to steer the agent (simple text patterns, not a full scan), shows the skills.sh security audits, then waits for your yes | Reads the skill's files and flags scripts, program downloads and hooks, shows the skills.sh security audits and the exact command, then waits for your OK | Checks skills.sh security audits and warns; can be skipped | Checks install count, author and GitHub stars | Quality Score, with Pro; what it measures isn't stated | Scans for prompt injection; analyzes executable parts in a sandbox | Not stated for the directory; on Enterprise plans, skill scanning can block an upload |
| Point and click | A scrollable picker in chats that can show panels; otherwise a numbered menu | Yes: a side-bar view, a Details panel and a one-confirmation install | Interactive picker in the terminal | No, chat only | Yes, website; one-click install with Pro | No; nothing to pick | Yes |
| Similar VS Code extensions [7] | Not an extension | About 90 on the VS Code Marketplace and Open VSX browse, install or manage agent skills; the largest has about 113,000 installs, and several also browse skills.sh, install for many agents or review skills before install | Many of those extensions wrap it | Not an extension | Not an extension | Not an extension | Not an extension |
| Needs an account | No | No | No | No | Free account for search; paid plan for one-click install | Not stated | A claude.ai account, with code execution turned on |

## Other VS Code extensions

The VS Code Marketplace and Open VSX list about 90 extensions that browse, install, manage or check agent skills. Those closest to the Skillsinator extension, by what their store pages say:

| Extension | Installs or downloads | What it does |
| --- | --- | --- |
| Copilot MCP + Agent Skills Manager (AutomataLabs) | About 113,000 installs (Marketplace) | Searches, manages and installs skills and MCP servers for AI agents |
| Agent Skills (formulahendry) | About 9,000 installs (Marketplace), 3,800 downloads (Open VSX) | An agent skills marketplace and toolkit |
| Skills.sh — Agent Skills Manager (AbelMak) | About 1,000 installs (Marketplace), 9,000 downloads (Open VSX) | A skills.sh client for Claude Code, Cursor, Copilot, Windsurf and Codex |
| Claude Skill Viewer (genos-flow) | About 3,000 installs (Marketplace) | Previews, lints, packs, installs and trust-reviews skills |
| Agent Skills Marketplace & Manager (JakeSterns) | About 350 installs (Marketplace) | Browses skills and installs them with security scanning |
| Skills Manager (SilvanaTrabalon) | About 150 installs (Marketplace) | A visual interface for the `skills` command |
| Skills Manager by RayIci | 6 installs (Marketplace) | Browses skills.sh, shows a skill's files and audits, and manages installed skills |

Several more browse skills.sh, among them those by xiaxiangfeng, laurids, 1fc0nfig and bumkom. None of the ones found says it works in claude.ai. This list comes from the store pages only; the extensions were not installed or tried.

## Sources

Checked dates are `YYYY-MM-DD`. Refresh at each minor release or every six months, whichever comes first.

1. Skillsinator skill: [README.md](../README.md) and [skills/skillsinator/SKILL.md](../skills/skillsinator/SKILL.md) in this repository, commit `e97f546` (agent choice added after), checked 2026-12-16
2. Skillsinator VS Code extension: <https://github.com/owencorpening/oat-skillsinator>, README.md and package.json, commit `77d0698`, checked 2026-12-16
3. `skills` command: <https://github.com/vercel-labs/skills>, README and `docs/commands.md`, version 1.11.0, checked 2026-12-15
4. find-skills: `skills/find-skills/SKILL.md` in <https://github.com/vercel-labs/skills>, version 1.11.0, checked 2026-12-15
5. ClaudSkills: pricing at <https://claudskills.com/#pricing> and a skill listing at <https://claudskills.com/skills/teach-impeccable/>, checked 2026-12-15
6. Skillier: <https://www.producthunt.com/posts/1159587> and <https://www.skillier.ai/>, checked 2026-12-15
7. VS Code extensions: searches of the VS Code Marketplace (<https://marketplace.visualstudio.com/vscode>) for "agent skills", "claude skills", "SKILL.md", "skills.sh", "skill manager", "claude code skills", "skills marketplace" and "install skills", and of Open VSX (<https://open-vsx.org/>) for the first five; counts are each store's own figures, checked 2026-12-16
8. claude.ai's own directory: Claude Help Center, <https://support.claude.com/en/articles/12512180-use-skills>, <https://support.claude.com/en/articles/14328846-browse-skills-connectors-and-plugins-in-one-directory>, <https://support.claude.com/en/articles/12512198-creating-custom-skills> and <https://support.claude.com/en/articles/13837440-use-plugins-in-claude>, checked 2026-12-16, and the Explore path checked in the claude.ai app the same day; none says a skill can be installed by asking Claude in a chat

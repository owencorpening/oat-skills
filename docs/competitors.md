# Skillsinator and its alternatives

## Summary

The everyday alternative is the `skills` command itself (`npx skills`): it searches the skills.sh directory, lists and removes installed skills, and checks skills.sh security audits before installing, for Claude Code and over 70 other coding agents. Its companion skill, find-skills, puts the search and install inside an agent chat, judging skills by install count, author and GitHub stars. ClaudSkills is a large catalog website whose paid plan adds a quality score and one-click install through a Mac or Windows desktop app. Skillier skips browsing altogether: one skill picks the best few skills from a scanned index of about 4,000 and loads them for each request. Skillsinator wins on claude.ai: it is the only one of these that says it can put a skill into a claude.ai account, packaging it from a chat so it can be saved there. It also reads a skill's own files before installing and says whether it runs scripts, downloads programs or installs hooks. It shows the skills.sh security audits before asking to install; the `skills` command, when an agent runs it, warns only while it is already installing. And it is free with no account. It loses on track record: it is new, it runs only inside Claude, and in Claude Code it runs the same `skills` command underneath, so there it mostly adds a menu and a file review on top. From Claude Code it can install for the same agents that command supports. Its VS Code extension does the same from a side bar, for any of those agents, but does not yet show the security audits.

## Feature comparison

| Feature | Skillsinator skill [1] | Skillsinator VS Code extension [2] | `skills` command [3] | find-skills [4] | ClaudSkills [5] | Skillier [6] |
| --- | --- | --- | --- | --- | --- | --- |
| Price | Free | Free | Free | Free | Free to browse; Pro $79 a year or $9 a month; Lifetime $149 | Free to start; open-source Lite version |
| What it is | A skill | A VS Code extension; not yet on the Marketplace, so installed from a file built from the repo | A terminal command | A skill | A website, plus a Mac and Windows desktop app with Pro | A skill |
| Works in claude.ai | Yes: packages the skill so you can save it to your Claude account from a chat | No | No: claude.ai isn't among its supported agents | No: installs with the `skills` command | Not stated | Not stated; its page lists "Claude" without saying which product |
| Works in Claude Code | Yes | Installs for Claude Code by default; runs in VS Code, not inside Claude Code | Yes | Yes | Yes | Yes |
| Other agents | From Claude Code, installs for any agent the `skills` command supports; runs only inside Claude | Installs for any agent the `skills` command supports, chosen from a list and kept in a setting | Over 70, such as Codex, Cursor and OpenCode | Same as the `skills` command | Not stated | Cursor, Windsurf, Cline, OpenClaw and more |
| Finding skills | Search by what you want it to do: `skills find` in Claude Code, web search in claude.ai | Searches skills.sh as you type, with install counts | `skills find`, by keyword or GitHub owner | skills.sh leaderboard, then `skills find` | Its own catalog of 219,083+ skills; search for registered members | Picks 3 to 5 skills for each request automatically |
| Lists installed skills | Yes | Yes, Claude Code's only, in a side-bar view grouped by scope and source repo | Yes, `skills list` | No | Not stated | Not stated |
| Safety check before installing | Reads the skill's files and flags scripts, program downloads and hooks, shows the skills.sh security audits, then waits for your yes | Reads the skill's files and flags scripts, program downloads and hooks, shows the exact command, then waits for your OK; does not show the skills.sh security audits yet | Checks skills.sh security audits and warns; can be skipped | Checks install count, author and GitHub stars | Quality Score, with Pro; what it measures isn't stated | Scans for prompt injection; analyzes executable parts in a sandbox |
| Point and click | A scrollable picker in chats that can show panels; otherwise a numbered menu | Yes: a side-bar view, a Details panel and a one-confirmation install | Interactive picker in the terminal | No, chat only | Yes, website; one-click install with Pro | No; nothing to pick |
| Needs an account | No | No | No | No | Free account for search; paid plan for one-click install | Not stated |

## Sources

Checked dates are `YYYY-MM-DD`. Refresh at each minor release or every six months, whichever comes first.

1. Skillsinator skill: [README.md](../README.md) and [skills/skillsinator/SKILL.md](../skills/skillsinator/SKILL.md) in this repository, commit `e97f546` (agent choice added after), checked 2026-12-16
2. Skillsinator VS Code extension: <https://github.com/owencorpening/oat-skillsinator>, README.md and package.json, commit `c7bc7b9`, checked 2026-12-16
3. `skills` command: <https://github.com/vercel-labs/skills>, README and `docs/commands.md`, version 1.11.0, checked 2026-12-15
4. find-skills: `skills/find-skills/SKILL.md` in <https://github.com/vercel-labs/skills>, version 1.11.0, checked 2026-12-15
5. ClaudSkills: pricing at <https://claudskills.com/#pricing> and a skill listing at <https://claudskills.com/skills/teach-impeccable/>, checked 2026-12-15
6. Skillier: <https://www.producthunt.com/posts/1159587> and <https://www.skillier.ai/>, checked 2026-12-15

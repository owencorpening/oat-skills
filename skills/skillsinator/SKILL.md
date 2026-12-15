---
name: skillsinator
description: Browse, inspect and install Claude Code skills without typing npx commands. Use when the user types /skillsinator, asks what skills they have installed, wants to find a skill for something, or wants to install a skill.
---

# Skillsinator

An OAT tool. A step-by-step wizard for Claude Code skills: see what you have,
find new ones, read the details, and install with one confirmation.

## How to run it

Show this menu and wait for the user to pick a number:

```
Skillsinator
  1. My skills       (what's installed)
  2. Find skills     (search the skills.sh directory)
  3. Skill details   (read about one skill before installing)
  4. Install a skill
  5. Done           (or q, from any screen)
```

After each step, show the menu again unless the user picked 5.

**q quits from any screen.** If the user answers `q` (or `quit`) to any
prompt, at the menu, in a list, or when asked to confirm, stop the wizard
at once: run nothing more, install nothing, and reply with one line saying
Skillsinator is closed and `/skillsinator` opens it again. End every screen's
prompt with "or q to quit".

Keep every screen short. Number every list so the user can answer with a number.

### 1. My skills

Run the inventory script from this skill's folder (the folder holding this
SKILL.md), keeping the working directory at the user's project:

```
node <this-skill-folder>/scripts/inventory.mjs
```

It prints JSON. Show a numbered list grouped by scope ("user" applies to
every project; "project" only to the current one): name, then the
description cut to one line. Then offer: details on a number, or back to menu.

### 2. Find skills

Ask what they want a skill for, in a few words. Search the skills.sh
directory with:

```
curl -s "https://skills.sh/api/search?q=<words, URL-encoded>"
```

If that fails or returns nothing usable, say so and search the web for
`skills.sh <words>` instead. Show up to 10 results, numbered: skill name,
owner/repo, install count if given, one line on what it does. Mark any the
user already has (run the inventory to check). Then offer: details on a
number, install a number, search again, or back to menu.

### 3. Skill details

For the chosen skill, fetch its SKILL.md from its GitHub repo and show:
- what it does, in two or three plain sentences
- who publishes it (owner/repo) and its install count, if known
- whether it has scripts or hooks, which run code on the user's machine;
  if it does, say so clearly

Then offer: install it, or back.

### 4. Install a skill

Ask once: all projects (recommended) or this project only.
Then show the exact command and ask for a yes before running anything:

- All projects: `npx skills add <owner>/<repo> --skill <name> --agent claude-code -g -y`
- This project: `npx skills add <owner>/<repo> --skill <name> --agent claude-code -y`

Run it only after the user says yes. Afterwards run the inventory again and
confirm the skill now appears. If it doesn't, show the error and stop.
Tell the user to start a new Claude Code session so the skill loads.

## Rules

- Never install, remove or change anything without the user's yes to that
  exact command.
- Prefer a skill's original author repo over copies on directory sites.
- If Node.js or npx is missing, say so and stop; don't try to install them.

# oat-skills

Claude Code skills from OAT (Owen's Applied Thinking), by Owen Corpening.

## Skillsinator

Browse, inspect and install Claude Code skills without typing `npx` commands.
Type `/skillsinator` in Claude Code and pick from a numbered menu:

1. **My skills**: see what's installed, for all projects and this one
2. **Find skills**: search the skills.sh directory
3. **Skill details**: read what a skill does, and whether it runs code, before installing
4. **Install a skill**: one confirmation, no commands to type

Type `q` on any screen to quit.

Skillsinator always shows the exact command and waits for your yes before installing anything.

### Install

```
npx skills add owencorpening/oat-skills --skill skillsinator --agent claude-code -g
```

Then start a new Claude Code session and type `/skillsinator`.

Requires Node.js.

# oat-skills

Claude skills from OAT (Owen's Applied Thinking), by Owen Corpening.

## Skillsinator

Browse, review and install Claude skills without typing commands. Works in
**claude.ai** and in **Claude Code**. Type `/skillsinator` (or just ask to
find a skill) and pick from a numbered menu:

1. **My skills**: see what you have
2. **Find skills**: search for a skill by what you want it to do
3. **Skill details**: what a skill does, and whether it runs scripts,
   downloads programs or installs hooks, before you install it
4. **Install a skill**: one yes, no commands to type

Type `q` on any screen to quit.

In claude.ai, Skillsinator packages the skill so you can save it to your
Claude account from the chat. In Claude Code, it runs the install for you.
Either way it asks before installing anything.

### Install in claude.ai

1. Download this repo: on GitHub, **Code → Download ZIP**, then unzip it.
2. Zip the `skills/skillsinator` folder, keeping the folder itself at the top
   of the zip. From the unzipped repo's `skills` folder:
   `zip -r skillsinator.zip skillsinator`
3. In claude.ai, go to **Settings → Capabilities → Skills** and upload
   `skillsinator.zip`.

### Install in Claude Code

```
npx skills add owencorpening/oat-skills --skill skillsinator --agent claude-code -g
```

Then start a new Claude Code session and type `/skillsinator`.

Claude Code mode needs Node.js and git.

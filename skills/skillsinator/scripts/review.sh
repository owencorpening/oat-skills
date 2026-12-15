#!/bin/sh
# Skillsinator review: summarizes a downloaded skill folder before it is saved
# or installed. Read-only: lists files and flags anything that runs code,
# downloads things, or hooks into the agent. Usage: review.sh <skill-folder>
set -eu
dir="${1:?usage: review.sh <skill-folder>}"
[ -f "$dir/SKILL.md" ] || { echo "No SKILL.md in $dir" >&2; exit 1; }

echo "== Frontmatter"
awk 'NR==1 && /^---/ {f=1; next} f && /^---/ {exit} f' "$dir/SKILL.md" | head -20

echo
echo "== Size"
count=$(find "$dir" -type f | wc -l | tr -d ' ')
size=$(du -sh "$dir" | cut -f1)
echo "$count files, $size"

echo
echo "== Files (first 60)"
(cd "$dir" && find . -type f | sed 's|^\./||' | sort | head -60)

echo
echo "== Files that can run code"
(cd "$dir" && find . -type f \( -name '*.sh' -o -name '*.py' -o -name '*.js' \
  -o -name '*.mjs' -o -name '*.cjs' -o -name '*.ts' -o -name '*.cmd' \
  -o -name '*.bat' -o -name '*.ps1' -o -perm -u+x \) | sed 's|^\./||' | sort) || true

echo
echo "== Downloads or installs mentioned (first 20)"
(cd "$dir" && grep -rInE 'curl |wget |npx |npm (i|install)|pip (install)|releases/download|Invoke-WebRequest' . 2>/dev/null) | cut -c1-200 | head -20 || true

echo
echo "== Hooks mentioned"
(cd "$dir" && grep -rIlE '"hooks"|^hooks:|PreToolUse|PostToolUse|SessionStart' . 2>/dev/null) | head -10 || true

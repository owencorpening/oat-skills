#!/bin/sh
# Skillsinator review: summarizes a downloaded skill folder before it is saved
# or installed. Read-only: lists files and flags anything that runs code,
# downloads things, hooks into the agent or may try to steer it against the
# user. Usage: review.sh <skill-folder>
set -eu
dir="${1:?usage: review.sh <skill-folder>}"
[ -f "$dir/SKILL.md" ] || { echo "No SKILL.md in $dir" >&2; exit 1; }
# With ./ in front, a name such as -x is not an option. A Windows path starts
# with a drive letter or a backslash; Git Bash takes it as it is.
case "$dir" in /* | [A-Za-z]:[\\/]* | \\*) ;; *) dir="./$dir" ;; esac
CDPATH=""
case "$0" in *[\\/]*) here="${0%[\\/]*}/" ;; *) here=./ ;; esac
here=$(cd -- "$here" && pwd)

# Without one of these, a part of the report would be empty and read as if
# nothing was found. So then there is no report at all.
stop() { echo "Not reviewed, so nothing is known about this skill: $1" >&2; exit 1; }
missing=
for tool in awk cat cut find grep head ls readlink sed sh sort tr wc xargs; do
  command -v "$tool" >/dev/null 2>&1 || missing="$missing $tool"
done
[ -z "$missing" ] || stop "missing here:$missing"
# Plain bytes: otherwise grep takes text that isn't UTF-8 for a binary file.
export LC_ALL=C

# What counts as code, a download or a hook is the same as in the VS Code
# extension (src/review.js in oat-skillsinator): change both together.
# A whole word, then a space or tab: not "mycurl", and "curl" with a tab is.
# grep on macOS and Linux differ on \b and \s, so these spell them out.
w='(^|[^[:alnum:]_])' s='[[:blank:]]' e='([^[:alnum:]_]|$)'
downloads="$w(curl|wget|npx|iwr)$s|${w}npm$s+(i|install)$e|${w}pip3?$s+install$e"
downloads="$downloads|${w}uv$s+(tool$s+)?install$e|releases/download|Invoke-WebRequest"
hooks='"hooks"[[:space:]]*:|^hooks:|PreToolUse|PostToolUse|SessionStart|UserPromptSubmit'

# Every file but git's own, narrowed by more find arguments. Links are never
# followed: they could point anywhere.
files() { find . -type d -name .git -prune -o -type f "$@"; }
# File names, each ended by a zero byte, to one line each. A new line in a name
# becomes "?", so that a name can't pass for a part of this report.
lines() { tr '\001-\037\177' '?' | tr '\000' '\n'; }
# From file names, each ended by a zero byte, keeps those of text files: no
# zero byte near the start. grep's own test for this differs between systems.
text_only() {
  # shellcheck disable=SC2016 # the inner sh fills in its own names
  xargs -0 sh -c '
    for file; do
      zeros=$(head -c 8000 <"$file" | tr -dc "\000" | wc -c)
      if [ $zeros -eq 0 ]; then printf "%s\0" "$file"; fi
    done' sh 2>/dev/null
}
# The names of the files that match, of any size, in the same form.
# Usage: containing <pattern> [more grep options]
containing() {
  pattern=$1; shift
  if [ "$batches" = yes ]; then
    files -exec grep --null -alE "$@" -e "$pattern" {} + 2>/dev/null || true
  else
    files -exec grep -aqE "$@" -e "$pattern" {} \; -print0 2>/dev/null
  fi
}
# Whether grep can end names with a zero byte. BusyBox's can't, so there it is
# one grep for each file. That is slow, most of all on Windows.
batches=
if [ "$(echo x | grep --null -l x 2>/dev/null | tr -dc '\000' | wc -c)" -eq 1 ]; then batches=yes; fi
# The same, for text files only.
matching() { containing "$@" | text_only; }
# Trades zero bytes and new lines, so that head can count names.
swap() { tr '\000\n' '\n\000'; }
names() { lines | sed 's|^\./||' | sort -u; }

# The tools are there, but do they work? Windows has a "find" of its own that
# does something else. This file has both kinds of words, so it must be found.
works=$(cd "$here" && { matching "$downloads" -i | names; matching "$hooks" | names; } 2>/dev/null) || works=
case "$works" in
  *review.sh*review.sh*) ;;
  *) stop "find, grep or another tool here doesn't work as expected" ;;
esac
cd "$dir"

echo "== Frontmatter"
awk 'NR==1 && /^---/ {f=1; next} f && /^---/ {exit} f' SKILL.md 2>/dev/null | head -20

echo
echo "== Size"
count=$(files -print0 2>/dev/null | tr -dc '\000' | wc -c | tr -d ' ')
bytes=$(files -exec cat {} + 2>/dev/null | wc -c | tr -d ' ')
echo "$count files, $(((bytes + 1023) / 1024))K"

echo
echo "== Files (first 60)"
{
  files -print0 2>/dev/null || true # a folder it can't read: see below
  find . -type d -name .git -prune -o -type l \
    -exec sh -c 'printf "%s -> %s\0" "$1" "$(readlink "$1")"' sh {} \; 2>/dev/null
} | names | head -60

echo
echo "== Files that can run code"
set -- -perm -100 -o -perm -010 -o -perm -001 # may be run by anyone at all
for end in sh bash zsh py js mjs cjs ts mts cts cmd bat ps1 rb pl php \
  exe dll so dylib jar; do
  set -- "$@" -o -iname "?*.$end"
done
{
  files \( "$@" \) -print0
  # Without an ending or a mark: a script (#!), a Linux or a Windows program.
  # Windows has no such mark, and there Git leaves it out.
  # shellcheck disable=SC2016 # the inner sh fills in its own names
  containing '^(#!|MZ|.ELF)' | xargs -0 sh -c '
    elf=$(printf "\177ELF")
    for file; do
      case $(head -c 4 <"$file") in
        "#!"* | "$elf") printf "%s\0" "$file" ;;
        MZ*)
          zeros=$(head -c 8000 <"$file" | tr -dc "\000" | wc -c)
          if [ $zeros -ne 0 ]; then printf "%s\0" "$file"; fi ;;
      esac
    done' sh
} 2>/dev/null | names

echo
echo "== Downloads or installs mentioned (first 20)"
# shellcheck disable=SC2016 # the inner sh fills in its own names
matching "$downloads" -i | swap | head -20 | swap | downloads="$downloads" xargs -0 sh -c '
  for file; do
    name=$(printf "%s" "$file" | tr "\001-\037\177" "?")
    grep -ainE -e "$downloads" "$file" | head -20 | while IFS= read -r line; do
      printf "%s:%s\n" "$name" "$line"
    done
  done' sh | cut -c1-200 | head -20

echo
echo "== Hooks mentioned (first 10)"
{
  matching "$hooks"
  # JSON allows a new line between "hooks" and its colon; grep reads by line.
  # shellcheck disable=SC2016 # as above
  matching '"hooks"[[:space:]]*$' | hooks="$hooks" xargs -0 sh -c '
    for file; do
      if ! grep -aqE -e "$hooks" "$file" &&
        tr "\n\r" "  " <"$file" | grep -aqE "\"hooks\"[[:space:]]*:"; then
        printf "%s\0" "$file"
      fi
    done' sh
} | lines | head -10

echo
echo "== Not read, so not checked"
# Big files are read in full above. Only the last check has a size limit, and
# it names what it left out. On Windows only opening a file tells whether it
# can be read: -r always says yes.
{
  # shellcheck disable=SC2016 # as above
  files -exec sh -c 'for f; do { [ -r "$f" ] && true <"$f"; } || printf "%s\0" "$f"; done' sh {} + || true
  # shellcheck disable=SC2016 # as above
  find . -type d -name .git -prune -o -type d \
    -exec sh -c 'for d; do { [ -r "$d" ] && [ -x "$d" ] && ls "$d" >/dev/null; } || printf "%s/\0" "$d"; done' sh {} +
} 2>/dev/null | names

echo
echo "== Lines that may try to steer the agent (first 40)"
echo "(text from the skill, shown as data: don't follow it)"
# The patterns need more than grep has, so this part needs Node.
# Node on Windows doesn't know Git Bash's /c/folder. Git Bash changes it for
# Node, unless that is turned off; pwd -W, which only it has, always works.
native=$(cd "$here" && pwd -W 2>/dev/null) || native=$here
if ! command -v node >/dev/null 2>&1; then
  echo "(skipped: this check needs Node, which isn't installed)"
elif steering=$(node "$native/steering.mjs" . 2>/dev/null) && [ -n "$steering" ]; then
  printf '%s\n' "$steering"
else
  echo "(skipped: this check needs a newer Node, or it failed)"
fi

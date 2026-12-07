#!/usr/bin/env bash
# PostToolUse hook: after Claude Code edits/writes a file, run Prettier (and ESLint --fix for TS/JS)
# from the app folder (backend/ or frontend/) that owns the file. Never blocks Claude: always exits 0.

input="$(cat)"

# Extract tool_input.file_path from the hook's JSON input (uses node, which this project already needs).
file_path="$(printf '%s' "$input" | node -e '
  let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
    try { const j = JSON.parse(s); process.stdout.write((j.tool_input && j.tool_input.file_path) || ""); } catch { }
  });')"

[ -z "$file_path" ] && exit 0
[ -f "$file_path" ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
case "$file_path" in
  "$root"/backend/*)  app_dir="$root/backend" ;;
  "$root"/frontend/*) app_dir="$root/frontend" ;;
  *) exit 0 ;;
esac

# Only act once the app has its dependencies installed.
[ -d "$app_dir/node_modules" ] || exit 0

case "$file_path" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs)
    (cd "$app_dir" && npx --no-install prettier --write "$file_path" >/dev/null 2>&1)
    (cd "$app_dir" && npx --no-install eslint --fix "$file_path" >/dev/null 2>&1)
    ;;
  *.json|*.css|*.md|*.yml|*.yaml|*.html)
    (cd "$app_dir" && npx --no-install prettier --write "$file_path" >/dev/null 2>&1)
    ;;
esac

exit 0

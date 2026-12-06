#!/usr/bin/env bash
# Usage: scaffold.sh <folder> "<App Name>" [theme-color] [emoji] ["description"] ["Short name"]
# Creates <repo-root>/<folder>/{index.html,manifest.json,sw.js,icons/icon.svg} from templates.
set -euo pipefail
FOLDER="${1:?folder name required (e.g. my-app)}"
NAME="${2:?app name required}"
COLOR="${3:-#4c1d95}"
EMOJI="${4:-🚀}"
DESC="${5:-$NAME}"
SHORT="${6:-$NAME}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
case "$FOLDER" in */*|.*|"") echo "folder must be a single directory name (no slashes, not hidden)" >&2; exit 1;; esac
DEST="$ROOT/$FOLDER"
[ -e "$DEST" ] && { echo "$DEST already exists - refusing to overwrite" >&2; exit 1; }
CACHE="$(printf '%s' "$FOLDER" | tr -c 'A-Za-z0-9\n' '-' | tr 'A-Z' 'a-z')"
mkdir -p "$DEST/icons"
render() { # escape sed replacement chars
  local esc_name esc_short esc_desc
  esc_name="$(printf '%s' "$NAME"  | sed -e 's/[&|\\]/\\&/g')"
  esc_short="$(printf '%s' "$SHORT" | sed -e 's/[&|\\]/\\&/g')"
  esc_desc="$(printf '%s' "$DESC"  | sed -e 's/[&|\\]/\\&/g')"
  sed -e "s|{{APP_NAME}}|$esc_name|g" -e "s|{{SHORT_NAME}}|$esc_short|g" -e "s|{{APP_DESCRIPTION}}|$esc_desc|g" \
      -e "s|{{THEME_COLOR}}|$COLOR|g" -e "s|{{EMOJI}}|$EMOJI|g" -e "s|{{CACHE_NAME}}|$CACHE|g" "$1" > "$2"
}
render "$HERE/templates/index.html"    "$DEST/index.html"
render "$HERE/templates/manifest.json" "$DEST/manifest.json"
render "$HERE/templates/sw.js"         "$DEST/sw.js"
render "$HERE/templates/icon.svg"      "$DEST/icons/icon.svg"
echo "Created $DEST"
echo "Next: build the app in $FOLDER/index.html, then add it to README.md and CLAUDE.md,"
echo "      run: node $HERE/verify.js http://localhost:8765/$FOLDER/  (after: python3 -m http.server 8765 from the repo root)"

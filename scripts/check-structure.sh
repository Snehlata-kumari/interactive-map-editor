#!/usr/bin/env bash
# docs/standards.md, checked. Old violations are counted per file in the baseline;
# only new ones fail. --update rewrites the baseline.
cd "$(dirname "$0")/.." || exit 1
export LC_ALL=C
BASE=scripts/structure-baseline.txt
DIRS="app components lib"

scan() { # <rule> <regex> <dirs...>
  local rule=$1 re=$2; shift 2
  grep -rEo --include='*.ts' --include='*.tsx' -- "$re" "$@" 2>/dev/null |
    cut -d: -f1 | sed "s/^/$rule /"
}

server_only=$(grep -rlE '^import "server-only"' lib | sed -E 's|\.tsx?$||; s|^|@/|' | paste -sd'|' -)

found=$({
  scan hex-colour '#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(' components app
  scan palette-class '(bg|text|border|ring|fill|stroke|from|to|via|outline)-(white|black|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3})\b' components app
  scan one-off-style '(text-\[[0-9]|shadow-\[|rounded-\[|z-\[)' components app
  scan native-select '<select\b' components app
  scan raw-img '<img ' components app
  scan any '(: any|as any|<any>)\b' $DIRS
  scan console-log 'console\.log' $DIRS
  scan inner-html 'dangerouslySetInnerHTML' $DIRS
  scan imports-app "from ['\"]@/app/" components lib
  if [ -n "$server_only" ]; then
    grep -rlE "^['\"]use client['\"]" $DIRS | while read -r f; do
      grep -E "^import " "$f" | grep -vE "^import type " | grep -qE "[\"']($server_only)[\"']" && echo "server-in-client $f"
    done
  fi
} | sort | uniq -c | awk '{print $2, $3, $1}')

if [ "$1" = "--update" ]; then echo "$found" > "$BASE"; echo "Baseline written"; exit 0; fi

new=$(echo "$found" | awk 'NR==FNR {old[$1" "$2]=$3; next} $3 > old[$1" "$2]+0 {print "✗ "$1": "$2" ("old[$1" "$2]+0" → "$3")"}' "$BASE" -)
if [ -n "$new" ]; then echo "$new"; exit 1; fi
echo "✓ No new structure violations"

#!/bin/bash
# Пуска Astra 6.3 (Codex CLI, high) по design/review/$ASTRA_BRIEF (по подразбиране ASTRA_BRIEF_body.md) за една тема.
#   design/tools/astra-run.sh <id> <ревю.md> [допълнително указание]
# Изисква: npm i -g @openai/codex и codex login --device-auth. Изход: $ASTRA_OUT/<id>/{report.md,run.log}
set -u
id="$1"; rev="$2"; note="${3:-}"
OUT="${ASTRA_OUT:-/tmp/astra}/$id"; mkdir -p "$OUT"
cd "$(dirname "$0")/../.."
timeout 3000 codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -s workspace-write \
  -c sandbox_workspace_write.network_access=true -o "$OUT/report.md" \
  "Изпълни заданието в design/review/${ASTRA_BRIEF:-ASTRA_BRIEF_body.md} за тема <id> = $id; ревюто за темата е design/review/$rev (намери раздела за \`$id\`). $note Работната папка е коренът на хранилището. За снимки и временни файлове ползвай папката $OUT (напр. SP=$OUT при t_section.js). Playwright и Chromium са инсталирани (NODE_PATH=\$(npm root -g)); не инсталирай нищо. Други агенти работят едновременно по други теми: пиши само във файловете на $id и не пускай git команди, които променят дървото (stash, checkout, reset, commit). Накрая върни отчета от заданието (≤15 реда, на български)." > "$OUT/run.log" 2>&1
echo "$id exit $? $(date -u +%H:%M)"

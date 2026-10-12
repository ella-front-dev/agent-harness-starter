#!/usr/bin/env bash
# 막는 실패: 에이전트가 린트·타입 에러가 있는 코드를 남기고 "완료"라고 하는 것.
# 피드백 루프: 검사가 실패하면 exit 2 → 에러 내용이 모델에게 돌아가 스스로 고친다.

# ── 프로젝트에 맞게 수정 ───────────────────────────
# 비워두면 package.json의 lint / typecheck 스크립트를 자동으로 찾는다.
CHECK_CMD=""
# ────────────────────────────────────────────────

input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')

# 코드 파일이 아니면 검사하지 않는다 (md, json 등)
case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.vue|*.svelte) ;;
  *) exit 0 ;;
esac

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

if [ -z "$CHECK_CMD" ] && [ -f package.json ]; then
  pm="npm"
  [ -f pnpm-lock.yaml ] && pm="pnpm"
  [ -f yarn.lock ] && pm="yarn"
  for s in lint typecheck; do
    if jq -e ".scripts.\"$s\"" package.json >/dev/null 2>&1; then
      CHECK_CMD="${CHECK_CMD:+$CHECK_CMD && }$pm run -s $s"
    fi
  done
fi

[ -z "$CHECK_CMD" ] && exit 0

if ! output=$(bash -c "$CHECK_CMD" 2>&1); then
  {
    echo "검사 실패 ($CHECK_CMD). 아래 에러를 고친 뒤 계속하세요:"
    printf '%s\n' "$output" | tail -n 40
  } >&2
  exit 2
fi
exit 0

#!/usr/bin/env bash
# 막는 실패: 되돌릴 수 없는 명령(대량 삭제, 강제 푸시 등)을 에이전트가 실행하는 것.
# settings.json의 deny와 이중 안전장치. deny는 패턴이 정확해야 걸리지만,
# 이 훅은 명령 문자열 전체를 검사하므로 `cd x && rm -rf y` 같은 조합도 잡는다.
# exit 2 = 실행 차단 + stderr 메시지가 모델에게 전달된다.

input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
[ -z "$cmd" ] && exit 0

patterns=(
  'rm[[:space:]]+-[a-zA-Z]*r[a-zA-Z]*f'
  'rm[[:space:]]+-[a-zA-Z]*f[a-zA-Z]*r'
  'git[[:space:]]+push.*(--force|-f([[:space:]]|$))'
  'git[[:space:]]+reset[[:space:]]+--hard'
  'git[[:space:]]+clean[[:space:]]+-[a-zA-Z]*f'
  'chmod[[:space:]]+-R[[:space:]]+777'
  '(cat|less|head|tail)[[:space:]]+[^|]*\.env'
)

for p in "${patterns[@]}"; do
  if printf '%s' "$cmd" | grep -Eq "$p"; then
    echo "차단됨: 위험한 명령입니다 ($cmd). 꼭 필요하면 사용자에게 직접 실행을 요청하세요." >&2
    exit 2
  fi
done
exit 0

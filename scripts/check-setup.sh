#!/usr/bin/env bash
# 막는 실패: 훅이 조용히 꺼져 있는데(jq 없음, 실행 권한 없음) 켜진 줄 아는 것.
# 템플릿으로 새 프로젝트를 만든 직후 한 번 실행한다:  bash scripts/check-setup.sh

cd "$(dirname "$0")/.." || exit 1
ok=0

pass() { echo "  ✓ $1"; }
fail() { echo "  ✗ $1"; ok=1; }

echo "필수 도구"
command -v jq  >/dev/null && pass "jq 설치됨" || fail "jq 없음 → 훅이 동작하지 않음 (brew install jq / apt install jq)"
command -v git >/dev/null && pass "git 설치됨" || fail "git 없음"

echo "훅 실행 권한"
for f in .claude/hooks/*.sh; do
  [ -x "$f" ] && pass "$f" || fail "$f 실행 권한 없음 → chmod +x $f"
done

echo "설정 파일"
jq empty .claude/settings.json 2>/dev/null && pass "settings.json 문법 정상" || fail "settings.json JSON 오류"

echo "채우지 않은 [대괄호]"
left=$(grep -n '\[[^]]*\]' CLAUDE.md | grep -v '^\s*<!--' | grep -v '\[ \]' | head -n 5)
[ -z "$left" ] && pass "CLAUDE.md 모두 채움" || { fail "CLAUDE.md에 남은 자리표시자:"; echo "$left" | sed 's/^/      /'; }

echo "보안"
grep -q 'settings.local.json' .gitignore 2>/dev/null && pass ".gitignore에 settings.local.json" || fail ".gitignore에 .claude/settings.local.json 추가 필요"
grep -q '^\.env' .gitignore 2>/dev/null && pass ".gitignore에 .env" || fail ".gitignore에 .env 추가 필요"

echo ""
[ $ok -eq 0 ] && echo "모두 통과" || echo "위 ✗ 항목을 해결하세요"
exit $ok

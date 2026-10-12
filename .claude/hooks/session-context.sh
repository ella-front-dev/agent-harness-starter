#!/usr/bin/env bash
# 막는 실패: 에이전트가 현재 브랜치·변경 상태·진행 상황을 모르고 작업을 시작하는 것.
# SessionStart 훅의 stdout은 세션 컨텍스트로 들어간다.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

echo "## 세션 시작 정보"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "- 브랜치: $(git branch --show-current)"
  changed=$(git status --porcelain | wc -l | tr -d ' ')
  echo "- 커밋되지 않은 변경 파일: ${changed}개"
  echo "- 최근 커밋: $(git log -1 --pretty='%h %s' 2>/dev/null)"
fi

if [ -f progress.md ]; then
  echo ""
  echo "## progress.md (앞부분)"
  head -n 30 progress.md
fi
exit 0

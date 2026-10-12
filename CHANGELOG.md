# Changelog

변경할 때마다 **무엇을, 왜** 바꿨는지 한 줄씩 남깁니다.

## v0.1 — 2026-10-12
- 최초 버전: CLAUDE.md 틀, 권한, 훅 3개(세션 정보·위험 명령 차단·편집 후 검사), 리뷰어 서브에이전트, Skill 틀과 commit-message Skill, progress.md, 설치 확인 스크립트

## v0.1.1 — 2026-10-12
- 공식 문서 기준으로 수정: 권한 패턴을 `Bash(cmd:*)`에서 `Bash(cmd *)` 형식으로 변경
- 리뷰어: `tools`에 Bash 패턴을 쓸 수 없어서 `Bash` + `permissionMode: plan`(읽기 전용)으로 변경
- Skill 틀을 `.claude/skills/_template`에서 `templates/skill/`로 이동: skills 폴더 안에 두면 `_`를 붙여도 실제 Skill로 인식됨

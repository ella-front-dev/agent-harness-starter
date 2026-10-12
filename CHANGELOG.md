# Changelog

변경할 때마다 **무엇을, 왜** 바꿨는지 한 줄씩 남깁니다.

## v0.1 — 2026-10-12
- 최초 버전: CLAUDE.md 틀, 권한, 훅 3개(세션 정보·위험 명령 차단·편집 후 검사), 리뷰어 서브에이전트, Skill 틀과 commit-message Skill, progress.md, 설치 확인 스크립트

## v0.1.1 — 2026-10-12
- 공식 문서 기준으로 수정: 권한 패턴을 `Bash(cmd:*)`에서 `Bash(cmd *)` 형식으로 변경
- 리뷰어: `tools`에 Bash 패턴을 쓸 수 없어서 `Bash` + `permissionMode: plan`(읽기 전용)으로 변경
- Skill 틀을 `.claude/skills/_template`에서 `templates/skill/`로 이동: skills 폴더 안에 두면 `_`를 붙여도 실제 Skill로 인식됨

## v0.2 — 2026-10-12
- 훅 3개와 설치 확인 스크립트를 bash(`.sh`)에서 Node(`.mjs`)로 전환: Windows에서 bash·jq 없이 동작하게 하려고. jq가 없으면 훅이 조용히 꺼지는 문제도 함께 사라짐
- 필요한 도구가 `git`, `jq`에서 `git`, Node 18 이상으로 바뀜
- 훅 공통 함수(입력 읽기, 차단)를 `.claude/hooks/lib.mjs`로 분리
- 위험 명령 차단 훅에 Windows 셸의 대량 삭제와 `.env` 출력 패턴 추가
- commit-message Skill: feat·fix·refactor 커밋에 CHANGELOG 한 줄을 함께 남기도록 추가: 기능별 변경 기록이 빠지지 않게
- 세션 시작·위험 명령 차단 훅에 node 확인 추가: node가 없거나 차단 훅이 실패하면 경고하고 명령을 막아, 차단이 조용히 꺼지지 않게. 이 두 훅은 Windows에서 Git Bash가 필요해 check-setup에서 확인
- 새 프로젝트 초기화 스크립트 `scripts/init-project.mjs` 추가: "Use this template"은 모든 파일을 복사해서 템플릿 자체의 README·CHANGELOG·progress.md가 새 프로젝트에 남았기 때문. `templates/project/`의 빈 틀로 바꾸고, 기본은 미리보기, 템플릿 저장소와 커밋 안 된 파일에서는 실행을 거부, 두 번 실행해도 안전
- check-setup: 새 프로젝트에서 초기화를 안 했으면 ✗로 알림

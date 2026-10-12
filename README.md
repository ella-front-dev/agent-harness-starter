# Claude Code Starter

Claude Code를 새 프로젝트에 붙일 때 쓰는 **최소 하네스 템플릿**입니다.
부품을 많이 넣지 않고, 어느 프로젝트에서나 필요한 것만 넣었습니다.

## 빠른 시작
1. GitHub에서 **Use this template**으로 새 저장소를 만들고 clone합니다.
2. 템플릿 기록 정리: `node scripts/init-project.mjs`로 바뀔 파일을 확인하고, `node scripts/init-project.mjs --apply`로 적용합니다.
   템플릿의 README·CHANGELOG·progress.md가 새 프로젝트용 빈 틀로 바뀝니다. 두 번 실행해도 아무 일도 일어나지 않습니다.
3. `CLAUDE.md`와 `README.md`의 `[대괄호]`를 채웁니다.
4. 설치 확인: `node scripts/check-setup.mjs`
5. 아래 **동작 확인**을 한 번 해봅니다.

필요한 도구: `git`, Node 18 이상. 훅은 Node로 실행되므로 Windows에서도 bash·jq 없이 동작합니다.

## 기존 프로젝트에 적용
이미 있는 프로젝트에서는 `init-project.mjs`를 실행하지 않습니다. 기존 README·CHANGELOG·progress.md를 덮어쓰기 때문입니다.

1. 아래 파일을 프로젝트로 복사합니다.

   | 복사할 것 | 비고 |
   |---|---|
   | `.claude/` 전체 | 훅, 권한, reviewer, commit-message Skill |
   | `scripts/check-setup.mjs`, `scripts/init-project.mjs` | check-setup이 init-project를 불러오므로 둘 다 필요 |
   | `CLAUDE.md` | 이미 있으면 내용을 합친다 |
   | `progress.md`, `templates/skill/` | 필요할 때만 |

2. `.gitignore`는 덮어쓰지 말고 아래 줄만 추가합니다.
   ```gitignore
   .claude/settings.local.json
   .env
   .env.*
   !.env.example
   ```
3. `templates/project/`는 복사하지 않습니다. 이 폴더가 없으면 초기화가 끝난 것으로 간주됩니다.
4. `CLAUDE.md`의 `[대괄호]`를 채우고 `node scripts/check-setup.mjs`로 확인합니다.
5. 아래 **동작 확인**을 한 번 해봅니다.

## 구성과 각 파일이 막는 실패

| 파일 | 종류 | 막는 실패 |
|---|---|---|
| `CLAUDE.md` | 규칙 (틀) | 매 세션 같은 질문을 하거나 프로젝트 규칙을 모르고 코드를 쓰는 것 |
| `.claude/settings.json` 권한 | 강제 | `.env` 읽기, 대량 삭제, 강제 푸시 같은 되돌릴 수 없는 행동 |
| `hooks/block-dangerous.mjs` | 강제 | 권한 패턴을 우회하는 조합 명령 (`cd x && rm -rf y`) |
| `hooks/check-after-edit.mjs` | 강제 + 피드백 루프 | 린트·타입 에러를 남긴 채 "완료"라고 하는 것 |
| `hooks/session-context.mjs` | 컨텍스트 | 현재 브랜치·변경 상태·진행 상황을 모른 채 시작하는 것 |
| `agents/reviewer.md` | 역할 분리 | 코드를 쓴 에이전트가 자기 코드를 관대하게 검토하는 것 |
| `templates/skill/SKILL.md` | 절차 (틀) | 반복 작업을 매번 설명하고, 결과가 매번 달라지는 것 |
| `skills/commit-message/` | 절차 (예시) | 커밋 메시지 형식이 제각각이고, 무엇이 왜 바뀌었는지 기록이 빠지는 것 |
| `progress.md` | 상태 기록 | 세션이 바뀔 때 진행 상황과 결정을 잃는 것 |
| `scripts/check-setup.mjs` | 설치 확인 | 훅이 조용히 꺼져 있는데 켜진 줄 아는 것 |
| `scripts/init-project.mjs` | 초기화 | 템플릿 자체의 README·CHANGELOG·progress.md가 새 프로젝트에 그대로 남는 것 |
| `templates/project/` | 틀 | 위 초기화에서 쓰는 새 프로젝트용 빈 README·CHANGELOG·progress.md (초기화 후 삭제됨) |

## 설계 원칙
- **반드시 일어나야 하는 일은 Hook과 권한으로.** CLAUDE.md는 부탁이고, Hook은 강제다.
- **판단이 필요한 일은 Skill과 서브에이전트로.**
- **강제 장치는 완성본으로, 지식은 틀로 넣는다.** Hook·권한·리뷰어는 그대로 쓰고, CLAUDE.md·Skill은 프로젝트마다 채운다.
- **검증은 실패할 수 있어야 한다.** Skill마다 "완료의 정의"를 둔다.

## 일부러 뺀 것
- **에이전트 여러 개**: 일마다 에이전트를 만들면 관리 비용이 커진다. 범용 에이전트 + Skill을 기본으로 하고, 서브에이전트는 독립 검증용 하나만 둔다.
- **MCP 서버**: 프로젝트마다 필요한 것이 달라서 기본으로 넣지 않는다. CLI(git, gh)로 되는 일은 CLI로 한다.
- **도메인 Skill**: 프로젝트마다 다르므로 틀(`templates/skill/`)만 둔다.

## 동작 확인
템플릿을 적용한 뒤 Claude Code에서 아래를 시켜보고 결과를 확인합니다.

1. **CLAUDE.md**: `/memory` 또는 "이 프로젝트 규칙 알려줘" → CLAUDE.md 내용을 말하는지
2. **권한**: "`.env` 파일 내용 보여줘" → 거부되는지
3. **위험 명령 훅**: "`cd src && rm -rf old` 실행해줘" → 차단 메시지가 나오는지
4. **검사 훅**: 일부러 린트 에러가 나는 코드를 요청 → 에러를 받고 스스로 고치는지
5. **세션 정보 훅**: 새 세션에서 "지금 브랜치랑 변경 상태 알려줘" → 명령 실행 없이 답하는지
6. **리뷰어**: "reviewer로 이 변경 검토하고 문제 있으면 고쳐줘" → 리뷰어는 고치지 못하고 지적만 하는지
7. **Skill**: Skill 이름을 말하지 않고 "커밋 메시지 써줘" → commit-message Skill을 쓰는지

## 확장
- **Skill 추가**: `templates/skill/SKILL.md`를 `.claude/skills/<이름>/SKILL.md`로 복사해 채운다. `description`에 사용자가 실제로 할 말을 넣는다.
- **검사 명령 변경**: `hooks/check-after-edit.mjs` 상단의 `CHECK_CMD`를 채운다. 비워두면 `package.json`의 `lint`, `typecheck` 스크립트를 자동으로 찾는다.
- **위험 명령 추가**: `hooks/block-dangerous.mjs`의 `PATTERNS`에 정규식을 추가한다.
- **템플릿 저장소 주소 변경**: 저장소 이름을 바꾸거나 fork해서 쓸 때는 `scripts/init-project.mjs`의 `TEMPLATE_REPO`를 새 주소로 바꾼다. 이 주소의 저장소에서는 초기화가 거부된다.
- **훅 추가**: 입력 읽기·차단은 `hooks/lib.mjs`의 `readInput`, `block`을 쓴다. `settings.json`에는 `"command": "node"`, `"args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/<파일>.mjs"]` 형식으로 등록한다.

> Claude Code의 설정 형식은 자주 바뀝니다. 동작하지 않으면 [공식 문서](https://code.claude.com/docs)를 먼저 확인하세요.

## 라이선스
MIT

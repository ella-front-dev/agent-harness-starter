// 막는 실패: 되돌릴 수 없는 명령(대량 삭제, 강제 푸시 등)을 에이전트가 사람 확인 없이 실행하는 것.
// settings.json의 ask·deny와 이중 안전장치. 설정 규칙은 패턴이 정확해야 걸리지만,
// 이 훅은 명령 문자열 전체를 검사하므로 `cd x && rm -rf y` 같은 조합도 잡는다.
//   ASK_PATTERNS: 필요할 때가 있으므로 막지 않고 사용자에게 승인을 받는다
//   BLOCK_PATTERNS: 승인해도 에이전트가 할 일이 아니므로 막는다 (키 출력 등)
import { readInput, block, ask } from './lib.mjs';

const ASK_PATTERNS = [
  [/\brm\s+-[a-z]*r[a-z]*f/i, '대량 삭제'],     // rm -rf, rm -fr
  [/\brm\s+-[a-z]*f[a-z]*r/i, '대량 삭제'],
  [/\bgit\s+push\b.*(--force(?![-\w])|\s-f\b)/, '강제 푸시'], // --force-with-lease는 걸리지 않는다
  [/\bgit\s+reset\s+--hard\b/, '커밋하지 않은 변경 버리기'],
  [/\bgit\s+clean\s+-[a-z]*f/, '추적하지 않는 파일 삭제'],
  [/\bRemove-Item\b.*-Recurse\b.*-Force\b/i, '대량 삭제'], // PowerShell
  [/\brmdir\s+\/s\b/i, '대량 삭제'],                       // cmd
];

const BLOCK_PATTERNS = [
  /\bchmod\s+-R\s+777\b/,
  /\b(cat|less|head|tail|type|Get-Content)\b[^|]*\.env\b/i, // .env 출력
];

const input = await readInput();
const cmd = input?.tool_input?.command ?? '';

if (BLOCK_PATTERNS.some((p) => p.test(cmd))) {
  block(`차단됨: 위험한 명령입니다 (${cmd}). 꼭 필요하면 사용자에게 직접 실행을 요청하세요.`);
}

const hit = ASK_PATTERNS.find(([p]) => p.test(cmd));
if (hit) {
  ask(`되돌릴 수 없는 명령입니다 (${hit[1]}). 지우는 경로·대상 브랜치가 맞는지 확인한 뒤 승인하세요.`);
}

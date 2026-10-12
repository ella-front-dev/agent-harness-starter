// 막는 실패: 되돌릴 수 없는 명령(대량 삭제, 강제 푸시 등)을 에이전트가 실행하는 것.
// settings.json의 deny와 이중 안전장치. deny는 패턴이 정확해야 걸리지만,
// 이 훅은 명령 문자열 전체를 검사하므로 `cd x && rm -rf y` 같은 조합도 잡는다.
import { readInput, block } from './lib.mjs';

const PATTERNS = [
  /\brm\s+-[a-z]*r[a-z]*f/i,                    // rm -rf, rm -fr
  /\brm\s+-[a-z]*f[a-z]*r/i,
  /\bgit\s+push\b.*(--force\b|\s-f\b)/,          // 강제 푸시
  /\bgit\s+reset\s+--hard\b/,
  /\bgit\s+clean\s+-[a-z]*f/,
  /\bchmod\s+-R\s+777\b/,
  /\b(cat|less|head|tail|type|Get-Content)\b[^|]*\.env\b/i, // .env 출력
  /\bRemove-Item\b.*-Recurse\b.*-Force\b/i,      // PowerShell 대량 삭제
  /\brmdir\s+\/s\b/i,                            // cmd 대량 삭제
];

const input = await readInput();
const cmd = input?.tool_input?.command ?? '';

const hit = PATTERNS.find((p) => p.test(cmd));
if (hit) {
  block(`차단됨: 위험한 명령입니다 (${cmd}). 꼭 필요하면 사용자에게 직접 실행을 요청하세요.`);
}

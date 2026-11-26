// 훅 공통 함수. Node만 있으면 Windows / macOS / Linux 어디서나 동작한다 (bash, jq 불필요).

export async function readInput() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

export const projectDir = () => process.env.CLAUDE_PROJECT_DIR || process.cwd();

// exit 2 = 차단. stderr 메시지가 Claude에게 전달된다.
export function block(message) {
  process.stderr.write(message + '\n');
  process.exit(2);
}

// 막지 않고 사용자 승인 창을 띄운다 (auto mode에서도). reason은 승인 창에 보인다.
export function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason },
    }) + '\n',
  );
  process.exit(0);
}

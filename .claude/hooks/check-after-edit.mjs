// 막는 실패: 에이전트가 린트·타입 에러가 있는 코드를 남기고 "완료"라고 하는 것.
// 피드백 루프: 검사가 실패하면 exit 2 → 에러 내용이 Claude에게 돌아가 스스로 고친다.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readInput, projectDir, block } from './lib.mjs';

// ── 프로젝트에 맞게 수정 ───────────────────────────
// 비워두면 package.json의 lint / typecheck 스크립트를 자동으로 찾는다.
const CHECK_CMD = '';
const CODE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte)$/;
// ────────────────────────────────────────────────

const input = await readInput();
const file = input?.tool_input?.file_path ?? '';
if (!CODE_EXT.test(file)) process.exit(0); // md, json 등은 검사하지 않는다

const dir = projectDir();

function detectCommand() {
  if (CHECK_CMD) return CHECK_CMD;
  const pkgPath = join(dir, 'package.json');
  if (!existsSync(pkgPath)) return '';
  const scripts = JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {};
  const pm = existsSync(join(dir, 'pnpm-lock.yaml')) ? 'pnpm'
    : existsSync(join(dir, 'yarn.lock')) ? 'yarn' : 'npm';
  return ['lint', 'typecheck']
    .filter((s) => scripts[s])
    .map((s) => `${pm} run -s ${s}`)
    .join(' && ');
}

const cmd = detectCommand();
if (!cmd) process.exit(0);

// shell: true → Windows에서는 npm.cmd 등을 cmd로, macOS/Linux에서는 sh로 실행한다.
const result = spawnSync(cmd, { cwd: dir, shell: true, encoding: 'utf8' });
if (result.status !== 0) {
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  block(`검사 실패 (${cmd}). 아래 에러를 고친 뒤 계속하세요:\n${output}`);
}

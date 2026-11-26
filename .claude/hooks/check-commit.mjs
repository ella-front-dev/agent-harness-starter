// 막는 실패: 잘못된 작성자로 커밋되거나, 공개하면 안 되는 내용이 커밋에 들어가는 것.
// `git commit` 명령이 실행되기 직전에 검사하고, 문제가 있으면 막는다 (exit 2 → 이유가 Claude에게 전달됨).
//   1) 이 저장소에 user.name·user.email이 설정되어 있는지 (전역 설정에만 의존하면 다른 계정으로 찍힌다)
//   2) 스테이징된 변경에 비밀 키·.env·금지어가 들어 있는지
// 금지어는 프로젝트마다 다르므로 템플릿에 두지 않는다. `.claude/forbidden-terms.local.txt`(git 제외)에
// 프로젝트가 직접 적는다. 파일이 없으면 금지어 검사는 건너뛴다. 형식은 forbidden-terms.example.txt 참고.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readInput, projectDir, block } from './lib.mjs';

const input = await readInput();
const cmd = input?.tool_input?.command ?? '';
if (!/\bgit\b[^|;&]*\bcommit\b/.test(cmd)) process.exit(0);

const dir = projectDir();
const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });

// 1) 작성자: 이 저장소 자체 설정(--local)이 있어야 한다
const local = (key) => (git('config', '--local', '--get', key).stdout ?? '').trim();
const missing = ['user.name', 'user.email'].filter((k) => !local(k));
if (missing.length > 0) {
  block(
    `커밋을 막았습니다: 이 저장소에 ${missing.join(', ')}이(가) 설정되어 있지 않습니다. ` +
    `전역 설정만 있으면 의도하지 않은 계정으로 커밋됩니다. 사용자에게 아래를 실행하도록 요청하세요:\n` +
    `  git config --local user.name "이름"\n  git config --local user.email "이메일"`,
  );
}

// 2) 스테이징된 변경 검사. -a / --all이면 추적 중인 파일의 모든 변경이 들어가므로 HEAD 기준으로 본다
const withAll = /\bcommit\b[^|;&]*(\s-[a-zA-Z]*a[a-zA-Z]*\b|\s--all\b)/.test(cmd);
const diffArgs = withAll ? ['diff', 'HEAD', '-U0', '--no-color'] : ['diff', '--cached', '-U0', '--no-color'];
const namesArgs = withAll ? ['diff', 'HEAD', '--name-only'] : ['diff', '--cached', '--name-only'];
const diff = git(...diffArgs).stdout ?? '';
const files = (git(...namesArgs).stdout ?? '').split('\n').filter(Boolean);

const found = [];

// 환경 파일·키 파일 (더미 값 예시 .env.example 등은 허용)
for (const f of files) {
  const base = f.split('/').pop();
  if (/^\.env(\.|$)/.test(base) && !/\.(example|sample|template)$/.test(base)) found.push(`${f}: 환경 파일이 스테이징됨 (더미 값만 있는지 확인)`);
  if (/\.(pem|p12|pfx)$/i.test(base) || /^id_(rsa|ed25519)$/.test(base)) found.push(`${f}: 키 파일이 스테이징됨`);
}

// 추가된 줄만 본다 (지우는 줄은 검사하지 않는다)
let file = '';
let lineNo = 0;
const added = [];
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) file = line.slice(6);
  else if (line.startsWith('@@')) lineNo = Number(/\+(\d+)/.exec(line)?.[1] ?? 0) - 1;
  else if (line.startsWith('+') && !line.startsWith('+++')) { lineNo += 1; added.push([file, lineNo, line.slice(1)]); }
}

const BUILTIN = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, '비밀 키 블록'],
  [/\b(AKIA|ASIA)[0-9A-Z]{16}\b/, 'AWS 액세스 키 형태'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'GitHub 토큰 형태'],
  [/\bsk-[A-Za-z0-9_-]{32,}\b/, 'API 키 형태'],
];
for (const [f, n, text] of added) {
  const hit = BUILTIN.find(([re]) => re.test(text));
  if (hit) found.push(`${f}:${n}: ${hit[1]}`);
}

// 프로젝트 금지어. 찾은 단어는 출력하지 않고 목록의 줄 번호만 알려준다 (출력 자체가 유출이 되지 않게)
const listFile = join(dir, '.claude', 'forbidden-terms.local.txt');
if (existsSync(listFile)) {
  const terms = readFileSync(listFile, 'utf8').split('\n').map((l, i) => [i + 1, l.trim()])
    .filter(([, l]) => l && !l.startsWith('#'))
    .map(([i, l]) => {
      const m = /^\/(.+)\/([a-z]*)$/.exec(l);
      try { return [i, m ? new RegExp(m[1], m[2]) : new RegExp(l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')]; } catch { return null; }
    })
    .filter(Boolean);
  // 커밋 메시지(-m)도 공개되므로 명령 문자열도 함께 본다
  const targets = [...added.map(([f, n, t]) => [`${f}:${n}`, t]), ['커밋 메시지', cmd]];
  for (const [where, text] of targets) {
    const t = terms.find(([, re]) => re.test(text));
    if (t) found.push(`${where}: 금지어 목록 ${t[0]}번째 줄과 일치`);
  }
  for (const f of files) {
    const t = terms.find(([, re]) => re.test(f));
    if (t) found.push(`${f}: 파일 경로가 금지어 목록 ${t[0]}번째 줄과 일치`);
  }
}

if (found.length > 0) {
  block(
    `커밋을 막았습니다. 공개하면 안 되는 내용이 있습니다:\n${found.slice(0, 20).map((s) => `  - ${s}`).join('\n')}\n` +
    `고친 뒤 다시 스테이징해서 커밋하세요. 오탐이면 사용자에게 알려 승인받으세요.`,
  );
}

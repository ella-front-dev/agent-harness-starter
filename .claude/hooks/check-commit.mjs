// 막는 실패: 잘못된 작성자로 커밋되거나, 공개하면 안 되는 내용이 커밋에 들어가는 것.
// `git commit` 명령이 실행되기 직전에 검사하고, 문제가 있으면 막는다 (exit 2 → 이유가 Claude에게 전달됨).
//   1) 이 저장소에 user.name·user.email이 설정되어 있는지 (전역 설정에만 의존하면 다른 계정으로 찍힌다)
//   2) 스테이징된 변경에 비밀 키·.env·금지어가 들어 있는지
// 금지어는 프로젝트마다 다르므로 템플릿에 두지 않는다. `.claude/forbidden-terms.local.txt`(git 제외)에
// 프로젝트가 직접 적는다. 파일이 없으면 금지어 검사는 건너뛴다. 형식은 forbidden-terms.example.txt 참고.
//
// 알려진 한계: 이 훅은 명령 문자열만 보고 판단한다.
//   - `git add && git commit`처럼 한 명령에 묶으면 add 전 상태를 검사하게 되므로 막고 나눠서 실행하게 한다.
//   - git alias(`git ci`), 스크립트·`$(...)` 안의 commit은 감지하지 못한다.
//   - `-F 파일`로 넘긴 메시지의 내용은 검사하지 않는다.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readInput, projectDir, block } from './lib.mjs';

const input = await readInput();
const cmd = input?.tool_input?.command ?? '';
if (!/\bgit\b[^|;&]*\bcommit\b/.test(cmd)) process.exit(0);

const dir = projectDir();
// core.quotepath=false: 한글 등 비ASCII 파일명이 "\355\225…"로 이스케이프되면 경로 검사가 빗나간다
const git = (...args) => spawnSync('git', ['-c', 'core.quotepath=false', ...args], { cwd: dir, encoding: 'utf8' });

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

// 훅은 명령이 실행되기 *전에* 돈다. add와 commit이 한 명령이면 add 전 상태를 보게 되어 검사가 무의미하다.
if (/\bgit\b[^|;&]*\b(add|rm|mv|stash|checkout|restore|reset|apply)\b[^|;&]*(&&|;|\|\|)[^|]*\bgit\b[^|;&]*\bcommit\b/.test(cmd)) {
  block('커밋을 막았습니다: 같은 명령에서 스테이징(add 등)과 commit을 함께 실행하면 스테이징 전 상태를 검사하게 되어 금지어·키 검사가 동작하지 않습니다. add를 먼저 따로 실행한 뒤 commit만 실행하세요.');
}

// 2) 검사할 범위. 기본은 스테이징된 변경.
//    -a/--all, --only/-o, --include/-i, `--` 뒤 경로가 있으면 스테이징과 다른 파일이 들어가므로 HEAD 기준으로 본다.
//    첫 커밋(HEAD 없음)은 빈 트리와 비교한다.
const wide = /\bcommit\b[^|;&]*(\s-[a-zA-Z]*[aoi][a-zA-Z]*(\s|$)|\s--(all|only|include)\b|\s--\s)/.test(cmd);
const base = git('rev-parse', '--verify', '-q', 'HEAD').status === 0 ? 'HEAD' : '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const range = wide ? [base] : ['--cached'];
const diff = git('diff', ...range, '-U0', '--no-color').stdout ?? '';
const files = (git('diff', ...range, '--name-only').stdout ?? '').split('\n').filter(Boolean);

const found = [];

// 환경 파일·키 파일 (더미 값 예시 .env.example 등은 허용)
for (const f of files) {
  const name = f.split('/').pop();
  if (/^\.env(\.|$)/.test(name) && !/\.(example|sample|template)$/.test(name)) found.push(`${f}: 환경 파일이 스테이징됨 (더미 값만 있는지 확인)`);
  if (/\.(pem|p12|pfx)$/i.test(name) || /^id_(rsa|ed25519)$/.test(name)) found.push(`${f}: 키 파일이 스테이징됨`);
}

// 추가된 줄만 본다. 파일 머리(diff --git ~ 첫 @@)는 내용이 아니므로 건너뛴다 (내용이 "++"로 시작하는 줄을 놓치지 않게)
let file = '';
let lineNo = 0;
let inHeader = false;
const added = [];
for (const line of diff.split('\n')) {
  if (line.startsWith('diff --git ')) { inHeader = true; continue; }
  if (inHeader) {
    if (line.startsWith('+++ ')) file = line.slice(4).replace(/^b\//, '').replace(/\t.*$/, '');
    else if (line.startsWith('@@')) inHeader = false;
    else continue;
  }
  if (line.startsWith('@@')) { lineNo = Number(/\+(\d+)/.exec(line)?.[1] ?? 0) - 1; inHeader = false; continue; }
  if (line.startsWith('+')) { lineNo += 1; added.push([file, lineNo, line.slice(1)]); }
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
  const terms = [];
  const bad = [];
  readFileSync(listFile, 'utf8').split('\n').forEach((raw, i) => {
    const l = raw.trim();
    if (!l || l.startsWith('#')) return;
    const m = /^\/(.+)\/([a-z]*)$/.exec(l);
    try {
      // g·y 플래그는 test()가 위치를 기억해 일치를 놓치게 하므로 뺀다
      terms.push([i + 1, m ? new RegExp(m[1], m[2].replace(/[gy]/g, '')) : new RegExp(l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')]);
    } catch {
      bad.push(i + 1);
    }
  });
  // 잘못된 줄을 조용히 버리면 금지어가 적용되지 않는데도 모른다
  if (bad.length > 0) {
    block(`커밋을 막았습니다: .claude/forbidden-terms.local.txt의 ${bad.join(', ')}번째 줄이 올바른 정규식이 아닙니다. 사용자에게 목록을 고치도록 요청하세요.`);
  }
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

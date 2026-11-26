// 막는 실패: 훅이 조용히 꺼져 있는데 켜진 줄 아는 것.
// 템플릿으로 새 프로젝트를 만든 직후 한 번 실행한다:  node scripts/check-setup.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isTemplateRepo, needsInit } from './init-project.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let ok = true;
const pass = (m) => console.log(`  ✓ ${m}`);
const fail = (m) => { console.log(`  ✗ ${m}`); ok = false; };

console.log('필수 도구');
const [major] = process.versions.node.split('.').map(Number);
major >= 18 ? pass(`Node ${process.versions.node}`) : fail(`Node ${process.versions.node} → 18 이상 필요`);
spawnSync('git', ['--version']).status === 0 ? pass('git 설치됨') : fail('git 없음');

console.log('설정 파일');
let settings;
try {
  settings = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
  pass('settings.json 문법 정상');
} catch (e) {
  fail(`settings.json 오류: ${e.message}`);
}

console.log('훅 스크립트');
if (settings) {
  const hooks = Object.entries(settings.hooks ?? {}).flatMap(([event, groups]) =>
    groups.flatMap((g) => (g.hooks ?? []).map((h) => ({ event, ...h }))),
  );
  if (hooks.length === 0) fail('등록된 훅이 없음');

  // args 형식(exec form)과 command 문자열 형식(shell form)을 모두 검사한다.
  // 경로를 하나도 찾지 못한 훅은 건너뛰지 않고 실패로 표시한다. (조용히 통과하는 것 방지)
  const toPath = (s) => s
    .replace(/["']/g, '')
    .replace(/\$\{?CLAUDE_PROJECT_DIR\}?/g, root);
  for (const h of hooks) {
    const text = [h.command ?? '', ...(h.args ?? [])].join(' ');
    const scripts = (text.match(/[^\s]*\.(mjs|cjs|js|sh|py|ps1)\b/g) ?? []).map(toPath);
    if (scripts.length === 0) {
      fail(`${h.event}: 스크립트 경로를 찾을 수 없음 → "${text}"`);
      continue;
    }
    for (const s of scripts) {
      existsSync(s) ? pass(`${h.event}: ${s.replace(root, '.')}`) : fail(`${h.event}: 없는 파일 ${s.replace(root, '.')}`);
    }
    if (h.command !== 'node' && /\.m?js\b/.test(text) === false && process.platform === 'win32') {
      fail(`${h.event}: Windows에서는 Git Bash 없이 동작하지 않을 수 있음 → node + .mjs 형식 권장`);
    }
  }

  // shell form(args 없음)은 Windows에서 Git Bash로 실행된다. 없으면 PowerShell로 넘어가 bash 문법이 깨지고,
  // 차단 훅이 exit 1로 끝나 명령이 그대로 통과한다. (System32의 WSL bash.exe는 Git Bash가 아니므로 git 위치로 찾는다)
  const shellForm = hooks.filter((h) => !h.args);
  if (process.platform === 'win32' && shellForm.length > 0) {
    const gitRoot = (spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout ?? '').trim()
      .replace(/[\\/]mingw64[\\/]libexec[\\/]git-core$/i, '');
    const candidates = [process.env.CLAUDE_CODE_GIT_BASH_PATH, gitRoot && join(gitRoot, 'bin', 'bash.exe')].filter(Boolean);
    const bash = candidates.find((p) => existsSync(p));
    bash
      ? pass(`Git Bash: ${bash}`)
      : fail(`Git Bash 없음 → ${shellForm.map((h) => h.event).join(', ')} 훅이 PowerShell로 실행되어 동작하지 않음. Git for Windows 설치 필요`);
  }
}

console.log('채우지 않은 [대괄호]');
const left = readFileSync(join(root, 'CLAUDE.md'), 'utf8')
  .split('\n')
  .map((line, i) => [i + 1, line])
  .filter(([, l]) => /\[[^\]\s][^\]]*\]/.test(l));
left.length === 0
  ? pass('CLAUDE.md 모두 채움')
  : (fail('CLAUDE.md에 남은 자리표시자:'), left.slice(0, 5).forEach(([n, l]) => console.log(`      ${n}: ${l.trim()}`)));

console.log('보안');
const gi = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : '';
gi.includes('settings.local.json') ? pass('.gitignore에 settings.local.json') : fail('.gitignore에 .claude/settings.local.json 추가 필요');
/^\.env/m.test(gi) ? pass('.gitignore에 .env') : fail('.gitignore에 .env 추가 필요');

console.log('커밋 안전장치');
const localGit = (k) => (spawnSync('git', ['config', '--local', '--get', k], { cwd: root, encoding: 'utf8' }).stdout ?? '').trim();
const who = [localGit('user.name'), localGit('user.email')];
who[0] && who[1]
  ? pass(`이 저장소의 커밋 작성자: ${who[0]} <${who[1]}>`)
  : fail('이 저장소에 user.name/user.email이 없음 (전역 설정으로 커밋됨) → git config --local user.name "이름" && git config --local user.email "이메일"');
settings && settings.attribution && 'commit' in settings.attribution
  ? pass('settings.json에 attribution 설정 (AI 표기 제어)')
  : fail('settings.json에 attribution이 없음 → 커밋·PR의 AI 표기가 환경 기본값을 따름');
gi.includes('forbidden-terms.local.txt') ? pass('.gitignore에 forbidden-terms.local.txt') : fail('.gitignore에 .claude/forbidden-terms.local.txt 추가 필요 (금지어 목록이 커밋됨)');
existsSync(join(root, '.claude/forbidden-terms.local.txt'))
  ? pass('금지어 목록 있음 (.claude/forbidden-terms.local.txt)')
  : console.log('  - 금지어 목록 없음: 커밋 금지어 검사는 건너뜁니다. 공개할 저장소면 forbidden-terms.example.txt를 참고해 만드세요 (필수 아님)');

console.log('프로젝트 초기화');
if (!needsInit()) pass('템플릿 기록 정리됨');
else if (isTemplateRepo()) pass('템플릿 저장소 (초기화 대상 아님)');
else fail('템플릿의 README·progress.md·CHANGELOG.md가 남아 있음 → node scripts/init-project.mjs --apply');

console.log('');
console.log(ok ? '모두 통과' : '위 ✗ 항목을 해결하세요');
process.exit(ok ? 0 : 1);

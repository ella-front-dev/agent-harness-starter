// 막는 실패: 템플릿 자체의 기록(README, CHANGELOG, progress.md)이 새 프로젝트에 그대로 남는 것.
// "Use this template"으로 만든 새 저장소에서 한 번 실행한다:
//   node scripts/init-project.mjs          미리보기 (아무것도 바꾸지 않음)
//   node scripts/init-project.mjs --apply  실제로 적용
import { existsSync, readFileSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// 이 템플릿 저장소의 GitHub 경로. origin이 이 주소면 실행을 거부한다.
const TEMPLATE_REPO = 'ella-front-dev/agent-harness-starter';
const REPLACE = ['README.md', 'CHANGELOG.md', 'progress.md']; // templates/project의 같은 이름 파일로 바꾼다
const REMOVE = ['TODO.md']; // 템플릿 전용. 새 프로젝트에는 틀 없이 지운다

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'templates/project');
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

export function isTemplateRepo() {
  const origin = (git('remote', 'get-url', 'origin').stdout ?? '').trim().toLowerCase()
    .replace(/\/$/, '').replace(/\.git$/, '');
  const repo = TEMPLATE_REPO.toLowerCase();
  return origin.endsWith(`/${repo}`) || origin.endsWith(`:${repo}`);
}

export const needsInit = () => existsSync(src);

function main() {
  const apply = process.argv.includes('--apply');
  const force = process.argv.includes('--force');
  // 이 저장소의 커밋 작성자. 전역 git 설정에 맡기면 의도하지 않은 계정으로 커밋될 수 있다 (check-commit 훅이 이 설정을 요구한다)
  // 값이 빠져 다음 옵션(--apply 등)을 값으로 읽지 않게, `--`로 시작하면 빈 값으로 본다
  const flag = (n) => { const i = process.argv.indexOf(n); const v = i >= 0 ? process.argv[i + 1] : undefined; return v?.startsWith('--') ? '' : v; };
  const gitName = flag('--git-name');
  const gitEmail = flag('--git-email');

  // templates/project는 맨 마지막에 지우므로, 없으면 이미 끝난 것이다. 중간에 실패했다면 남아 있어 다시 실행된다.
  if (!needsInit()) {
    console.log('이미 초기화되었습니다 (templates/project 없음). 바꿀 것이 없습니다.');
    return 0;
  }

  const problems = [];
  // git이 없으면 템플릿 저장소인지조차 알 수 없으므로 --force로도 넘기지 않는다.
  if (git('--version').error) {
    console.error('✗ git을 찾을 수 없습니다. git을 설치한 뒤 다시 실행하세요.');
    return 1;
  }
  if (Boolean(gitName) !== Boolean(gitEmail)) {
    problems.push('--git-name과 --git-email은 함께 줘야 합니다.');
  }
  if (isTemplateRepo() && !force) {
    problems.push(`템플릿 저장소(${TEMPLATE_REPO})에서는 실행할 수 없습니다. 새 프로젝트에서 실행하세요.`);
  }
  // 쓰기 전에 틀이 모두 있는지 확인한다. 중간에 하나가 없어 일부만 바뀐 채 멈추는 것을 막는다.
  const missing = REPLACE.filter((f) => !existsSync(join(src, f)));
  if (missing.length) problems.push(`templates/project에 틀이 없습니다: ${missing.join(', ')}`);
  // 바꿀 파일에 커밋 안 된 변경이 있으면 날아가므로 막는다. gitignore된 파일(!!)은 되돌릴 수 없으므로 함께 막는다.
  const status = git('status', '--porcelain', '--ignored', '--', ...REPLACE, ...REMOVE);
  if (status.status !== 0 && !force) {
    problems.push('git 저장소가 아니어서 되돌릴 수 없습니다. 그래도 진행하려면 --force');
  } else if (status.stdout?.trim()) {
    problems.push(`커밋하지 않았거나 git이 추적하지 않는 파일이 있습니다. 커밋하거나 다른 곳에 옮긴 뒤 다시 실행하세요.\n` +
      `  (이전 실행이 중간에 멈춘 경우라면 git checkout -- . 으로 되돌린 뒤 다시 실행)\n${status.stdout.trimEnd()}`);
  }

  console.log(apply ? '프로젝트 초기화' : '프로젝트 초기화 (미리보기 — 아무것도 바꾸지 않음)');
  for (const f of REPLACE) console.log(`  ${existsSync(join(root, f)) ? '교체' : '생성'}  ${f}  ← templates/project/${f}`);
  for (const f of REMOVE.filter((f) => existsSync(join(root, f)))) console.log(`  삭제  ${f}`);
  console.log('  삭제  templates/project/');
  if (gitName && gitEmail) console.log(`  설정  git user.name·user.email = ${gitName} <${gitEmail}> (이 저장소만)`);

  if (problems.length) {
    console.error('\n중단:');
    problems.forEach((p) => console.error(`  ✗ ${p}`));
    return 1;
  }
  if (!apply) {
    console.log('\n적용하려면: node scripts/init-project.mjs --apply');
    return 0;
  }

  const name = basename(resolve(root));
  for (const f of REPLACE) {
    writeFileSync(join(root, f), readFileSync(join(src, f), 'utf8').replaceAll('{{PROJECT_NAME}}', () => name));
  }
  for (const f of REMOVE) rmSync(join(root, f), { force: true });
  rmSync(src, { recursive: true, force: true });

  if (gitName && gitEmail) {
    git('config', '--local', 'user.name', gitName);
    git('config', '--local', 'user.email', gitEmail);
  }

  console.log('\n완료. 다음 단계:');
  console.log('  1. CLAUDE.md와 README.md의 [대괄호]를 채운다');
  console.log('  2. node scripts/check-setup.mjs');
  console.log('  3. 변경을 커밋한다');
  if (!(gitName && gitEmail)) {
    console.log('  ※ 커밋 작성자가 아직 정해지지 않았습니다 (이 저장소에 설정이 없으면 커밋 훅이 막습니다):');
    console.log('     git config --local user.name "이름" && git config --local user.email "이메일"');
  }
  return 0;
}

// check-setup.mjs가 isTemplateRepo, needsInit만 가져다 쓸 때는 실행하지 않는다.
// 심볼릭 링크(macOS /tmp → /private/tmp, Windows junction)를 거쳐도 같은 파일로 보도록 실제 경로끼리 비교한다.
// Windows는 드라이브 문자 대소문자가 섞여 들어올 수 있어 소문자로 맞춘다.
const real = (p) => {
  let r = p;
  try { r = realpathSync(p); } catch {}
  return process.platform === 'win32' ? r.toLowerCase() : r;
};
if (process.argv[1] && real(resolve(process.argv[1])) === real(fileURLToPath(import.meta.url))) {
  process.exitCode = main();
}

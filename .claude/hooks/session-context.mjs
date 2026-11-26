// 막는 실패: 에이전트가 현재 브랜치·변경 상태·진행 상황을 모르고 작업을 시작하는 것.
// SessionStart 훅의 stdout은 세션 컨텍스트로 들어간다.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { projectDir } from './lib.mjs';

const dir = projectDir();
const git = (...args) => {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

const lines = ['## 세션 시작 정보'];
if (git('rev-parse', '--is-inside-work-tree') === 'true') {
  const changed = (git('status', '--porcelain') ?? '').split('\n').filter(Boolean).length;
  lines.push(`- 브랜치: ${git('branch', '--show-current')}`);
  lines.push(`- 커밋되지 않은 변경 파일: ${changed}개`);
  lines.push(`- 최근 커밋: ${git('log', '-1', '--pretty=%h %s') ?? '없음'}`);
  // 작성자: 이 저장소 설정이 없으면 전역 설정으로 커밋되어 의도하지 않은 계정이 찍힐 수 있다
  const name = git('config', '--local', '--get', 'user.name');
  const email = git('config', '--local', '--get', 'user.email');
  lines.push(name && email
    ? `- 커밋 작성자: ${name} <${email}>`
    : '- ⚠ 커밋 작성자: 이 저장소에 user.name/user.email이 설정되어 있지 않습니다. 커밋 전에 사용자에게 설정을 요청하세요 (git config --local)');
}

// "## 제목" 아래 내용을 다음 "## "까지 잘라낸다
const section = (text, title) => {
  const all = text.split('\n');
  const start = all.findIndex((l) => l.startsWith('## ') && l.includes(title));
  if (start < 0) return null;
  const end = all.findIndex((l, i) => i > start && l.startsWith('## '));
  return all.slice(start, end < 0 ? undefined : end);
};
// 한 줄이 너무 길면 자른다 (긴 항목 하나가 나머지를 밀어내지 않게)
const clip = (l, n = 300) => (l.length > n ? `${l.slice(0, n)}… (이하 progress.md 참고)` : l);

const progress = join(dir, 'progress.md');
if (existsSync(progress)) {
  const text = readFileSync(progress, 'utf8');
  const summary = section(text, '요약');
  const next = section(text, '다음 세션');
  if (summary) {
    lines.push('', '## progress.md');
    lines.push(...summary.slice(0, 12).map((l) => clip(l)));
    if (next) lines.push('', ...next.slice(0, 12).map((l) => clip(l)));
    lines.push('', '(전체는 progress.md를 읽을 것)');
  } else {
    // 요약 섹션이 없는 예전 형식: 앞부분을 그대로 보여준다
    lines.push('', '## progress.md (앞부분)');
    lines.push(...text.split('\n').slice(0, 30).map((l) => clip(l, 600)));
  }
}

console.log(lines.join('\n'));

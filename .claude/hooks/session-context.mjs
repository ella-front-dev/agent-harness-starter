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
}

const progress = join(dir, 'progress.md');
if (existsSync(progress)) {
  lines.push('', '## progress.md (앞부분)');
  lines.push(readFileSync(progress, 'utf8').split('\n').slice(0, 30).join('\n'));
}

console.log(lines.join('\n'));

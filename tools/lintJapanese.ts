/**
 * Runs the linter of the yomiyasu skill (.claude/skills/yomiyasu) on every Japanese document. It takes one file at a time.
 *
 * Its findings are candidates to review, not verdicts, and it has no way to silence a single one. So everything is printed,
 * but only errors (Markdown that does not render) fail the check. Terms to keep are listed in .yomiyasu-words/allow.txt.
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { findOriginals } from './translations.js';

const LINTER = '.claude/skills/yomiyasu/scripts/yomiyasu_lint.py';

const root = fileURLToPath(new URL('..', import.meta.url));
for (const file of findOriginals(root)) {
  console.log(`\n── ${file}`);
  const { status, error } = spawnSync('python3', [LINTER, file, '--doc-type', 'manual', '--fail-on', 'error'], {
    cwd: root,
    stdio: 'inherit',
  });
  if (error) throw error;
  if (status !== 0) process.exitCode = 1;
}

/** GitHub Actions のワークフローの約束。actionlint は構文を、ここはこのリポジトリの安全上の決まりを確かめる。 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import yaml from 'js-yaml';

interface Step {
  run?: string;
  uses?: string;
  with?: Record<string, unknown>;
}

interface Job {
  'timeout-minutes'?: number;
  permissions?: unknown;
  steps: Step[];
}

interface Workflow {
  on: Record<string, unknown>;
  permissions?: unknown;
  jobs: Record<string, Job>;
}

const DIRECTORY = new URL('../../.github/workflows/', import.meta.url);
const WORKFLOWS = readdirSync(DIRECTORY).filter((name) => /\.ya?ml$/.test(name));

const read = (name: string) => readFileSync(new URL(name, DIRECTORY), 'utf8');
const load = (name: string) => yaml.load(read(name)) as Workflow;
const stepsOf = (name: string) => Object.values(load(name).jobs).flatMap((job) => job.steps);

describe.each(WORKFLOWS)('%s', (name) => {
  it('GITHUB_TOKEN には contents: read だけを与える', () => {
    const workflow = load(name);
    expect(workflow.permissions).toEqual({ contents: 'read' });
    for (const job of Object.values(workflow.jobs)) expect(job.permissions).toBeUndefined();
  });

  it('外部の action はコミット SHA で固定し、版をコメントに書く', () => {
    const uses = read(name).split('\n').filter((line) => /^\s*(?:- )?uses:/.test(line));
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });

  it('checkout はトークンを .git/config に残さない', () => {
    for (const step of stepsOf(name)) {
      if (step.uses?.startsWith('actions/checkout@')) expect(step.with?.['persist-credentials']).toBe(false);
    }
  });

  // pull_request_target と workflow_run は、フォークのコードを Secrets や書き込み権限のある場所で動かしうる
  it('フォークのコードを、権限のある場所で動かさない', () => {
    expect(Object.keys(load(name).on)).not.toContain('pull_request_target');
    expect(Object.keys(load(name).on)).not.toContain('workflow_run');
  });

  it('run の中で、外から来る値を式で展開しない', () => {
    for (const step of stepsOf(name)) expect(step.run ?? '').not.toContain('${{');
  });

  it('依存の install スクリプトを走らせない', () => {
    for (const step of stepsOf(name)) {
      if (/\bnpm (ci|install)\b/.test(step.run ?? '')) expect(step.run).toContain('--ignore-scripts');
    }
  });

  it('すべてのジョブに timeout-minutes がある', () => {
    for (const job of Object.values(load(name).jobs)) {
      expect(job['timeout-minutes']).toBeGreaterThan(0);
      expect(job['timeout-minutes']).toBeLessThanOrEqual(15);
    }
  });
});

describe('ci.yml', () => {
  it('Secrets を使わない（フォークからの PR でも同じ検査が通る）', () => {
    expect(read('ci.yml')).not.toMatch(/\$\{\{\s*secrets\b/);
  });

  it('作ったバンドルを、アップロードせずに検査する', () => {
    const runs = load('ci.yml').jobs['worker-bundle']?.steps.map((step) => step.run ?? '') ?? [];
    expect(runs).toContain('npm run build');
    for (const run of runs.filter((command) => command.includes('cf deploy'))) expect(run).toContain('--dry-run');
    expect(runs.join('\n')).toContain('cf deploy --prebuilt --dry-run');
  });
});

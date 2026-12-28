/** What the GitHub Actions workflows promise. actionlint checks the syntax, and this checks the security rules of this repository. */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import yaml from 'js-yaml';

interface Step {
  env?: Record<string, string>;
  run?: string;
  uses?: string;
  with?: Record<string, unknown>;
}

interface Job {
  if?: string;
  needs?: string[];
  env?: Record<string, string>;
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

/**
 * Workflows that need more than contents: read. They start from no permissions at all, and only these jobs get these.
 * Scorecard uploads its findings to code scanning and signs the results that it publishes.
 */
const JOB_PERMISSIONS: Record<string, Record<string, Record<string, string>>> = {
  'scorecard.yml': { analysis: { 'security-events': 'write', 'id-token': 'write' } },
};

const read = (name: string) => readFileSync(new URL(name, DIRECTORY), 'utf8');
const load = (name: string) => yaml.load(read(name)) as Workflow;
const stepsOf = (name: string) => Object.values(load(name).jobs).flatMap((job) => job.steps);

describe.each(WORKFLOWS)('%s', (name) => {
  it('give GITHUB_TOKEN only contents: read, or exactly the job permissions listed here', () => {
    const { permissions, jobs } = load(name);
    const exception = JOB_PERMISSIONS[name];
    expect(permissions).toEqual(exception ? {} : { contents: 'read' });
    const granted = Object.entries(jobs).flatMap(([id, job]) =>
      job.permissions === undefined ? [] : [[id, job.permissions]],
    );
    expect(Object.fromEntries(granted)).toEqual(exception ?? {});
  });

  it('pin external actions to a commit SHA, with the version in a comment', () => {
    const uses = read(name)
      .split('\n')
      .filter((line) => /^\s*(?:- )?uses:/.test(line));
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });

  it('do not leave the checkout token in .git/config', () => {
    for (const step of stepsOf(name)) {
      if (step.uses?.startsWith('actions/checkout@')) expect(step.with?.['persist-credentials']).toBe(false);
    }
  });

  // pull_request_target and workflow_run can run code from forks where secrets or write access are available
  it('do not run code from forks with privileges', () => {
    expect(Object.keys(load(name).on)).not.toContain('pull_request_target');
    expect(Object.keys(load(name).on)).not.toContain('workflow_run');
  });

  it('do not expand outside values as expressions inside run', () => {
    for (const step of stepsOf(name)) expect(step.run ?? '').not.toContain('${{');
  });

  it('do not run the install scripts of dependencies', () => {
    for (const step of stepsOf(name)) {
      if (/\bnpm (ci|install)\b/.test(step.run ?? '')) expect(step.run).toContain('--ignore-scripts');
    }
  });

  it('set timeout-minutes on every job', () => {
    for (const job of Object.values(load(name).jobs)) {
      expect(job['timeout-minutes']).toBeGreaterThan(0);
      expect(job['timeout-minutes']).toBeLessThanOrEqual(15);
    }
  });
});

describe('ci.yml', () => {
  const { deploy, ...checks } = load('ci.yml').jobs;

  it('uses no secrets in the checks (so that they also pass on PRs from forks)', () => {
    expect(JSON.stringify(checks)).not.toMatch(/\bsecrets\b/);
  });

  it('deploys only what was pushed to main, after every check, and only where it was turned on', () => {
    expect(deploy?.if).toBe(
      "github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.DEPLOY_TO_CLOUDFLARE == 'true'",
    );
    expect([...(deploy?.needs ?? [])].sort()).toEqual(Object.keys(checks).sort());
  });

  it('gives the Cloudflare token only to the step that deploys, and no Spotify credentials at all', () => {
    const { steps = [], ...job } = deploy ?? {};
    const withSecrets = steps.filter((step) => JSON.stringify(step).includes('secrets.'));
    expect(withSecrets.map((step) => step.run)).toEqual(['npx --no-install cf deploy --prebuilt']);
    expect(JSON.stringify(job)).not.toContain('secrets.');
    expect(JSON.stringify(deploy)).not.toContain('SPOTIFY');
  });

  it('builds what it deploys with the settings in the repository variables', () => {
    const build = deploy?.steps.find((step) => step.run === 'npm run build');
    expect(build?.env).toEqual({ TIME_ZONE: '${{ vars.TIME_ZONE }}', CARD_WIDTH: '${{ vars.CARD_WIDTH }}' });
  });

  it('uses the real logo only in what it deploys, and checks weekly that the build can still get it', () => {
    const builds = (job?: Job) =>
      (job?.steps ?? []).flatMap(({ run = '' }) => (/npm run build/.test(run) ? [run] : []));
    expect(builds(deploy)).toEqual(['npm run build']);
    for (const run of Object.values(checks).flatMap(builds)) expect(run).toContain('--mode e2e');
    expect(builds(load('links.yml').jobs['logo'])).toEqual(['npm run build']);
  });

  it('checks the bundle without uploading it', () => {
    const runs = load('ci.yml').jobs['worker-bundle']?.steps.map((step) => step.run ?? '') ?? [];
    expect(runs).toContain('npm run build -- --mode e2e');
    for (const run of runs.filter((command) => command.includes('cf deploy'))) expect(run).toContain('--dry-run');
    expect(runs.join('\n')).toContain('cf deploy --prebuilt --dry-run');
  });
});

/** The check that keeps the Japanese originals and their English translations in step (tools/translations.ts). */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';

import { checkAll, compare, findOriginals, outline, stamp, translationOf } from '../../tools/translations.js';

const ORIGINAL = `# 題名

[English](../guide.md) | 日本語

- [設定](setup.md#準備)
- [規約](https://example.com/ja/terms)

| 項目 | 値 |
|---|---|

\`\`\`sh
npm run dev  # 手元で動かす
\`\`\`
`;
const TRANSLATION = `# Title

English | [日本語](ja/guide.md)

- [Setup](setup.md#preparation)
- [Terms](https://example.com/en/terms)

| Item | Value |
|---|---|

\`\`\`sh
npm run dev  # Run it locally
\`\`\`
`;
const stamped = (translation = TRANSLATION, original = ORIGINAL) => stamp('docs/ja/guide.md', original, translation);
const problems = (translation: string, original = ORIGINAL) =>
  compare('docs/ja/guide.md', original, translation).join('\n');

describe('comparing a translation with its original', () => {
  it('accepts a stamped translation with the same structure', () => {
    expect(problems(stamped())).toBe('');
  });

  it('asks for an update once the original has changed, until it is stamped again', () => {
    const changed = ORIGINAL.replace('題名', '新しい題名');
    expect(problems(stamped(), changed)).toContain('has changed since it was translated');
    expect(problems(stamped(stamped(), changed), changed)).toBe('');
  });

  it('does not accept a translation without a stamp', () => {
    expect(problems(TRANSLATION)).toContain('has changed since it was translated');
  });

  it.each([
    ['a missing list item', '- [Setup](setup.md#preparation)\n', '', 'structure differs'],
    ['another heading level', '# Title', '## Title', 'structure differs'],
    ['a different command', 'npm run dev', 'npm run start', 'structure differs'],
    ['another link', 'setup.md', 'install.md', 'the link to docs/setup.md# in the original is missing'],
  ])('finds %s', (_name, from, to, message) => {
    expect(problems(stamped(TRANSLATION.replace(from, to)))).toContain(message);
  });

  it('keeps a single stamp when stamping repeatedly', () => {
    expect(stamped(stamped())).toBe(stamped());
  });
});

describe('translationOf', () => {
  it('puts names in capitals in the root, and the others in docs', () => {
    expect([translationOf('docs/ja/README.md'), translationOf('docs/ja/display-rules.md')]).toEqual([
      'README.md',
      'docs/display-rules.md',
    ]);
  });
});

describe('outline', () => {
  it('knows the ids that GitHub gives to headings, and explicit ones', () => {
    const { anchors } = outline('## 公開 API\n### What is `0.y.z`?\n<a id="quick-start"></a>\n');
    expect([...anchors]).toEqual(['公開-api', 'what-is-0yz', 'quick-start']);
  });

  it('does not read code as headings or links', () => {
    const { anchors, links } = outline('```md\n# not a heading\n[a](b.md)\n```\n');
    expect([anchors.size, links.length]).toEqual([0, 0]);
  });
});

describe('the documents of this repository', () => {
  it('match their originals', () => {
    expect(checkAll('.')).toEqual([]);
  });

  it('link to their other language at the top', () => {
    for (const original of findOriginals('.').filter((file) => !file.endsWith('/CLAUDE.md'))) {
      const translation = translationOf(original);
      const link = (from: string, to: string) => relative(dirname(from), to);
      expect(readFileSync(original, 'utf8')).toContain(`\n[English](${link(original, translation)}) | 日本語\n`);
      expect(readFileSync(translation, 'utf8')).toContain(`\nEnglish | [日本語](${link(translation, original)})\n`);
    }
  });
});

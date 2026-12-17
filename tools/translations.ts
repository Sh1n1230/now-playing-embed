/**
 * Keeps the Japanese documents (the originals, in docs/ja) and their English translations in step.
 *
 * A translation has the same name as its original. Names in capitals, such as README.md, are in the root, where GitHub
 * looks for them, and the others are in docs.
 *
 * Every translation ends with a stamp: a hash of the original it was translated from. When the original changes,
 * the stamp no longer matches and the check fails until somebody updates the translation and stamps it again.
 * The check cannot read meaning, so it also compares what both languages must share (headings, lists, tables, code, links).
 *
 *   npm run docs:check    report every mismatch
 *   npm run docs:stamp    after updating the translations, record the current originals
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGINALS = 'docs/ja';
const TRANSLATIONS = ['.', 'docs'];
const STAMP =
  /\n*<!-- Translated from \S+ \(sha256: ([0-9a-f]+|none)\)\. Run `npm run docs:stamp` after updating\. -->\n*$/;

const isOriginal = (file: string) => dirname(file) === ORIGINALS;
export const originalOf = (translation: string) => join(ORIGINALS, basename(translation));
export function translationOf(original: string): string {
  const name = basename(original);
  return /^[A-Z]+\.md$/.test(name) ? name : join('docs', name);
}

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** Adds or replaces the stamp at the end of a translation. */
export function stamp(original: string, originalText: string, translationText: string): string {
  const body = translationText.replace(STAMP, '').trimEnd();
  return `${body}\n\n<!-- Translated from ${original} (sha256: ${hashOf(originalText)}). Run \`npm run docs:stamp\` after updating. -->\n`;
}

export interface Outline {
  /** What both languages must have in the same order, such as "## heading" or "table row with 3 cells" */
  blocks: { kind: string; line: number }[];
  links: string[];
  /** Places that a #fragment can point to */
  anchors: Set<string>;
}

/** GitHub's id for a heading. Headings with an emoji shortcode need an explicit <a id="…"> to be linked. */
function slugOf(heading: string): string {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-');
}

/** Comments in code may be translated, so drop them before comparing. */
const withoutComment = (line: string) => line.replace(/(^|\s+)(#|\/\/)\s.*$/, '').trimEnd();

export function outline(markdown: string): Outline {
  const blocks: Outline['blocks'] = [];
  const links: string[] = [];
  const anchors = new Set<string>();
  let fence: string | null = null;

  markdown.split('\n').forEach((text, index) => {
    const add = (kind: string) => blocks.push({ kind, line: index + 1 });
    const marker = /^\s*(```+)(.*)$/.exec(text);
    if (marker && (fence === null || marker[1] === fence)) {
      add(fence === null ? `code block (${marker[2]})` : 'end of code block');
      fence = fence === null ? (marker[1] ?? null) : null;
      return;
    }
    if (fence !== null) {
      const code = withoutComment(text);
      if (code.trim() !== '') add(`code: ${code.trim()}`);
      return;
    }

    for (const [, id] of text.matchAll(/<a id="([^"]+)">/g)) if (id) anchors.add(id);
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) if (target) links.push(target);

    const heading = /^(#+) (.*)$/.exec(text);
    if (heading) {
      add(`${heading[1]} heading`);
      anchors.add(slugOf(heading[2] ?? ''));
    } else if (/^\s*\|/.test(text)) {
      add(`table row with ${text.split(/(?<!\\)\|/).length - 2} cells`);
    } else if (/^\s*(?:[-*]|\d+\.) /.test(text)) {
      add('list item');
    }
  });
  return { blocks, links, anchors };
}

/** The file in this repository that a link in `from` points to. A link that is only a #fragment points to `from` itself. */
function targetOf(from: string, link: string): string {
  const [path = ''] = link.split('#');
  return path === '' ? from : normalize(join(dirname(from), path));
}

const isExternal = (link: string) => /^[a-z]+:/i.test(link);

/** A link without what may differ between the languages: the folder and fragment of documents, and the language of external pages. */
function comparableLink(from: string, link: string): string {
  if (isExternal(link)) return link.replace(/\/(?:ja|en)(?=\/|$)/, '');
  const target = targetOf(from, link);
  return (isOriginal(target) ? translationOf(target) : target) + (link.includes('#') ? '#' : '');
}

/** Compares the translation with the original. Returns one message per mismatch. */
export function compare(original: string, originalText: string, translationText: string): string[] {
  const translation = translationOf(original);
  const problems: string[] = [];

  const recorded = STAMP.exec(translationText)?.[1];
  if (recorded !== hashOf(originalText)) {
    problems.push(
      `${translation}: ${original} has changed since it was translated. Update the translation, then run \`npm run docs:stamp\`.`,
    );
  }

  const from = outline(originalText);
  const to = outline(translationText);
  const length = Math.max(from.blocks.length, to.blocks.length);
  for (let i = 0; i < length; i++) {
    const [a, b] = [from.blocks[i], to.blocks[i]];
    if (a?.kind === b?.kind) continue;
    const describe = (file: string, block: typeof a) =>
      block ? `"${block.kind}" (${file}:${block.line})` : `nothing more in ${file}`;
    problems.push(
      `${translation}: the structure differs. The original has ${describe(original, a)}, the translation ${describe(translation, b)}.`,
    );
    break; // Everything after the first difference is shifted
  }

  // The switch between the languages becomes a link to the translation itself on both sides
  const linksOf = (file: string, links: string[]) => links.map((link) => comparableLink(file, link)).sort();
  const [expected, actual] = [linksOf(original, from.links), linksOf(translation, to.links)];
  const missing = (links: string[], others: string[]) => {
    const rest = [...others];
    return links.filter((link) => {
      const at = rest.indexOf(link);
      if (at >= 0) rest.splice(at, 1);
      return at < 0;
    });
  };
  for (const link of missing(expected, actual))
    problems.push(`${translation}: the link to ${link} in the original is missing.`);
  for (const link of missing(actual, expected))
    problems.push(`${translation}: the link to ${link} is not in the original.`);
  return problems;
}

/** Links to files and headings in this repository must exist, and stay in the language of the document. */
function checkLinks(root: string, file: string): string[] {
  const counterpart = isOriginal(file) ? translationOf(file) : originalOf(file);
  const problems: string[] = [];
  for (const link of outline(readFileSync(join(root, file), 'utf8')).links) {
    if (isExternal(link)) continue;
    const fragment = link.split('#')[1];
    const target = targetOf(file, link);
    if (!existsSync(join(root, target))) {
      problems.push(`${file}: ${link} does not exist.`);
      continue;
    }
    if (!target.endsWith('.md')) continue;
    if (fragment && !outline(readFileSync(join(root, target), 'utf8')).anchors.has(decodeURIComponent(fragment))) {
      problems.push(`${file}: ${link} points to a heading that does not exist.`);
    }
    // Only the switch between the languages may cross over
    if (target !== counterpart && isOriginal(target) !== isOriginal(file)) {
      problems.push(
        `${file}: ${link} leads to the other language. Link to ${isOriginal(file) ? originalOf(target) : translationOf(target)}.`,
      );
    }
  }
  return problems;
}

const markdownIn = (root: string, directory: string) =>
  readdirSync(join(root, directory))
    .filter((name) => name.endsWith('.md'))
    .map((name) => join(directory, name));

export const findOriginals = (root: string) => markdownIn(root, ORIGINALS);

/** Documents without a Japanese original, including those in the wrong folder. */
const findOrphans = (root: string) =>
  TRANSLATIONS.flatMap((directory) => markdownIn(root, directory)).filter(
    (file) => !existsSync(join(root, originalOf(file))) || translationOf(originalOf(file)) !== file,
  );

export function checkAll(root: string): string[] {
  const read = (file: string) => readFileSync(join(root, file), 'utf8');
  const problems = findOrphans(root).map(
    (file) => `${file}: there is no Japanese original ${originalOf(file)} that belongs to it.`,
  );
  for (const original of findOriginals(root)) {
    const translation = translationOf(original);
    if (!existsSync(join(root, translation))) {
      problems.push(`${original}: the English translation ${translation} does not exist.`);
      continue;
    }
    problems.push(
      ...compare(original, read(original), read(translation)),
      ...checkLinks(root, original),
      ...checkLinks(root, translation),
    );
  }
  return problems;
}

function stampAll(root: string): void {
  for (const original of findOriginals(root)) {
    const path = join(root, translationOf(original));
    if (!existsSync(path)) continue;
    const before = readFileSync(path, 'utf8');
    const after = stamp(original, readFileSync(join(root, original), 'utf8'), before);
    if (after === before) continue;
    writeFileSync(path, after);
    console.log(`Stamped ${translationOf(original)}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  if (process.argv[2] === 'stamp') stampAll(root);
  const problems = checkAll(root);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
  else console.log('The documents match their originals.');
}

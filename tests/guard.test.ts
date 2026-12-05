import { describe, expect, it } from 'vitest';
import {
  IDENTITY, RULES, dashLines, hasSecret, isHeld, lineRules, parseAddedLines, parsePrivateStrings,
  personalRule, privateMatcher, sameIdentity, scanMessage, scanText, stripExempt,
} from '../scripts/guard.mjs';

// Every bad sample below is put together in memory from harmless pieces,
// so this file never holds a line that the guard itself would flag.
const join = (...parts: string[]) => parts.join('');
const nobody = () => false;

describe('secrets', () => {
  it('flags known key prefixes', () => {
    expect(hasSecret(join('gh', 'p_', 'a'.repeat(36)))).toBe(true);
    expect(hasSecret(join('github', '_pat_', 'b'.repeat(40)))).toBe(true);
    expect(hasSecret(join('s', 'k-', 'c'.repeat(32)))).toBe(true);
    expect(hasSecret(join('AK', 'IA', 'D'.repeat(16)))).toBe(true);
  });

  it('flags a private key header', () => {
    expect(hasSecret(join('-----BEGIN', ' RSA PRIVATE', ' KEY-----'))).toBe(true);
  });

  it('flags a value assigned to a name ending in KEY, TOKEN or SECRET', () => {
    expect(hasSecret(join('API_', 'KEY', '=', 'abc123'))).toBe(true);
    expect(hasSecret(join('GITHUB_', 'TOKEN', ': ', 'abc123'))).toBe(true);
    expect(hasSecret(join('CLIENT_', 'SECRET', ' = "', 'abc123', '"'))).toBe(true);
  });

  it('leaves ordinary code alone', () => {
    expect(hasSecret('const key = propKey(p);')).toBe(false);
    expect(hasSecret('const SECRET_PATTERNS = [')).toBe(false);
    expect(hasSecret('export const COL_HAMMER_UP = 9;')).toBe(false);
    expect(hasSecret('a risky task with a mask')).toBe(false);
  });

  it('skips the lock file for the secret rule only', () => {
    const line = join('s', 'k-', 'c'.repeat(32));
    expect(lineRules('package-lock.json', line, nobody)).toEqual([]);
    expect(lineRules('src/main.ts', line, nobody)).toEqual([RULES.secret]);
  });
});

describe('personal details', () => {
  it('flags an ordinary email address', () => {
    expect(personalRule(join('write to someone', '@', 'example.com'))).toBe(RULES.email);
  });

  it('allows no reply addresses', () => {
    expect(personalRule(IDENTITY.email)).toBe(null);
    expect(personalRule(join('noreply', '@', 'example.com'))).toBe(null);
  });

  it('does not mistake package names or versions for email', () => {
    expect(personalRule('node_modules/@rollup/rollup-win32-x64-msvc')).toBe(null);
    expect(personalRule(join('phaser', '@', '4.2.1'))).toBe(null);
    expect(personalRule('@WORK.md')).toBe(null);
  });

  it('flags absolute paths into a user folder', () => {
    expect(personalRule(join('C:', '\\', 'Users', '\\', 'someone', '\\file.txt'))).toBe(RULES.userPath);
    expect(personalRule(join('c:', '/', 'users', '/', 'someone'))).toBe(RULES.userPath);
    expect(personalRule(join('open ', '/', 'Users', '/', 'someone/file'))).toBe(RULES.userPath);
    expect(personalRule(join('/', 'home', '/', 'someone'))).toBe(RULES.userPath);
  });

  it('leaves web addresses and relative paths alone', () => {
    expect(personalRule(join('https://example.com', '/', 'home', '/', 'page'))).toBe(null);
    expect(personalRule('src/world/map.ts')).toBe(null);
  });
});

describe('private strings', () => {
  it('reads one string per line and drops short ones', () => {
    expect(parsePrivateStrings('zebrafish\n\n# note\nabc\n  Quokka  \n')).toEqual(['zebrafish', 'Quokka']);
  });

  it('matches whole words, ignoring case', () => {
    const hit = privateMatcher(['zebrafish']);
    expect(hit('a ZebraFish swam by')).toBe(true);
    expect(hit('path/zebrafish/file')).toBe(true);
    expect(hit('zebrafishes are plural')).toBe(false);
    expect(hit('nothing here')).toBe(false);
  });

  it('copes with punctuation inside a string', () => {
    const hit = privateMatcher(['DESK-TOP.1']);
    expect(hit('on desk-top.1 today')).toBe(true);
    expect(hit('on desk-topx1 today')).toBe(false);
  });
});

describe('the dash rule', () => {
  it('flags an em dash, an en dash and a hyphen between words', () => {
    expect(dashLines(join('one ', '—', ' two'), 'markdown')).toEqual([1]);
    expect(dashLines(join('pages 1', '–', '5'), 'markdown')).toEqual([1]);
    expect(dashLines('a top-down view', 'markdown')).toEqual([1]);
    expect(dashLines('a 4-direction sprite', 'markdown')).toEqual([1]);
  });

  it('reports the right line numbers', () => {
    expect(dashLines('fine\nstand-in art\nfine\nwell-known.', 'markdown')).toEqual([2, 4]);
  });

  it('exempts code, backticks, links, file names, flags, lists, table rules and dates', () => {
    const text = [
      'Use `top-down` here.',
      'See [the docs](https://example.com/top-down) and https://example.com/a-b.',
      'Edit package-lock.json and private-strings.local.txt.',
      'Run it with --force-with-lease or -f.',
      '- a list item',
      '| --- | --- |',
      '---',
      'Dated 2026-12-05, scores from 0-100.',
      '```',
      'top-down inside a fence',
      '```',
      'src/top-down/file is a path.',
    ].join('\n');
    expect(dashLines(text, 'markdown')).toEqual([]);
  });

  it('exempts YAML frontmatter but not the text after it', () => {
    const text = ['---', 'name: play-test', 'description: a one-line thing', '---', 'A one-line thing.'].join('\n');
    expect(dashLines(text, 'markdown')).toEqual([5]);
  });

  it('exempts git trailers at the end of a commit message only', () => {
    const message = ['Add a thing', '', 'Body text.', '', 'Co-Authored-By: Some One <x>'].join('\n');
    expect(dashLines(message, 'message')).toEqual([]);
    expect(dashLines('Fix: top-down view', 'message')).toEqual([1]);
    expect(dashLines(['Add a top-down view', '', 'Reviewed-By: Some One'].join('\n'), 'message')).toEqual([1]);
  });

  it('strips only the exempt parts of a line', () => {
    expect(stripExempt('keep top-down but drop `in-code`')).toContain('top-down');
    expect(stripExempt('keep top-down but drop `in-code`')).not.toContain('in-code');
  });
});

describe('scanning text', () => {
  it('applies the dash rule to markdown only', () => {
    expect(scanText('README.md', 'stand-in art', nobody)).toEqual([{ file: 'README.md', line: 1, rule: RULES.dash }]);
    expect(scanText('src/a.ts', "const s = 'stand-in art';", nobody)).toEqual([]);
  });

  it('reports each rule with its line and never the text', () => {
    const text = ['fine', join('mail someone', '@', 'example.com'), 'zebrafish'].join('\n');
    const found = scanText('notes.txt', text, privateMatcher(['zebrafish']));
    expect(found).toEqual([
      { file: 'notes.txt', line: 2, rule: RULES.email },
      { file: 'notes.txt', line: 3, rule: RULES.privateString },
    ]);
    expect(JSON.stringify(found)).not.toContain('example.com');
  });

  it('checks commit messages for dashes and private strings', () => {
    const found = scanMessage('commit abc1234 message', 'Add zebrafish\n\nA well-known fix.', privateMatcher(['zebrafish']));
    expect(found.map((f) => [f.line, f.rule])).toEqual([[1, RULES.privateString], [3, RULES.dash]]);
  });
});

describe('the hold and the identity', () => {
  it('holds only when the first line says so', () => {
    expect(isHeld('Setup push waiting for go\n\n# Work')).toBe(true);
    expect(isHeld('Status: clear to push\n\nwaiting for go lower down')).toBe(false);
    expect(isHeld('WAITING FOR GO')).toBe(true);
  });

  it('accepts only the project identity', () => {
    expect(sameIdentity(IDENTITY.name, IDENTITY.email)).toBe(true);
    expect(sameIdentity('Someone Else', IDENTITY.email)).toBe(false);
    expect(sameIdentity(IDENTITY.name, join('someone', '@', 'example.com'))).toBe(false);
  });
});

describe('reading added lines from a diff', () => {
  it('finds each added line with its file and line number', () => {
    const diff = [
      'diff --git a/README.md b/README.md',
      '--- a/README.md',
      '+++ b/README.md',
      '@@ -3 +3,2 @@',
      '-old line',
      '+new line three',
      '+new line four',
      '@@ -10,0 +12 @@',
      '+new line twelve',
      'diff --git a/gone.txt b/gone.txt',
      '--- a/gone.txt',
      '+++ /dev/null',
      '@@ -1 +0,0 @@',
      '-removed',
    ].join('\n');
    expect(parseAddedLines(diff)).toEqual([
      { file: 'README.md', line: 3, text: 'new line three' },
      { file: 'README.md', line: 4, text: 'new line four' },
      { file: 'README.md', line: 12, text: 'new line twelve' },
    ]);
  });
});

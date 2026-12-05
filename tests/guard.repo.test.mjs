// Runs the whole guard against small throwaway git repos made in the system
// temp folder. Nothing here is a tracked fixture: each repo is built in the test
// and removed afterwards, and every bad sample is put together from harmless pieces.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { IDENTITY, PRIVATE_FILE, RULES, runGuard } from '../scripts/guard.mjs';

const made = [];

function makeRepo(who = IDENTITY) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'guard-test-'));
  made.push(dir);
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const write = (file, text) => {
    const full = path.join(dir, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  };
  const commit = (message) => {
    git('add', '-A');
    git('commit', '-q', '-m', message);
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', who.name);
  git('config', 'user.email', who.email);
  git('config', 'commit.gpgsign', 'false');
  git('config', 'core.autocrlf', 'false');
  write('.gitignore', `${PRIVATE_FILE}\nscratch/\n`);
  write(PRIVATE_FILE, 'zebrafish\n');
  write('README.md', '# A small repo\n\nPlain words only.\n');
  commit('Start the repo');
  return { dir, git, write, commit };
}

const rulesOf = (dir) => runGuard(dir).map((f) => f.rule);

afterEach(() => {
  while (made.length) rmSync(made.pop(), { recursive: true, force: true });
});

describe('the guard on a real repo', { timeout: 30000 }, () => {
  it('passes a clean repo', () => {
    const repo = makeRepo();
    expect(runGuard(repo.dir)).toEqual([]);
  });

  it('fails when the private strings file is missing', () => {
    const repo = makeRepo();
    rmSync(path.join(repo.dir, PRIVATE_FILE));
    expect(rulesOf(repo.dir)).toEqual([RULES.privateMissing]);
  });

  it('fails when a tracked file matches an ignore rule', () => {
    const repo = makeRepo();
    repo.write('notes.txt', 'kept by mistake\n');
    repo.commit('Add notes');
    repo.write('.gitignore', `${PRIVATE_FILE}\nscratch/\nnotes.txt\n`);
    repo.commit('Ignore notes');
    const found = runGuard(repo.dir);
    expect(found).toEqual([{ file: 'notes.txt', line: 0, rule: RULES.ignored }]);
  });

  it('fails on a commit made under another identity', () => {
    const repo = makeRepo({ name: 'Someone Else', email: ['someone', 'example.com'].join('@') });
    const rules = rulesOf(repo.dir);
    expect(rules).toContain(RULES.identity);
    expect(rules.every((r) => r === RULES.identity)).toBe(true);
  });

  it('still sees a secret that a later commit removed', () => {
    const repo = makeRepo();
    repo.write('config.txt', `value ${['gh', 'p_', 'a'.repeat(36)].join('')}\n`);
    repo.commit('Add config');
    repo.write('config.txt', 'value removed\n');
    repo.commit('Remove the value');
    const found = runGuard(repo.dir);
    expect(found).toHaveLength(1);
    expect(found[0].rule).toBe(RULES.secret);
    expect(found[0].file).toMatch(/^config\.txt in commit [0-9a-f]{7}$/);
    expect(found[0].line).toBe(1);
  });

  it('fails on a private string in a tracked file', () => {
    const repo = makeRepo();
    repo.write('src/a.txt', 'first line\nthe Zebrafish is here\n');
    repo.commit('Add a file');
    const found = runGuard(repo.dir);
    expect(found.map((f) => f.rule)).toEqual([RULES.privateString, RULES.privateString]);
    expect(found[0]).toEqual({ file: 'src/a.txt', line: 2, rule: RULES.privateString });
  });

  it('fails on a dash in a commit message and in new prose', () => {
    const repo = makeRepo();
    repo.write('README.md', '# A small repo\n\nPlain words only.\n\nA top-down view.\n');
    repo.commit('Add a top-down view');
    const found = runGuard(repo.dir);
    expect(found.map((f) => [f.file.replace(/[0-9a-f]{7}/, 'X'), f.line, f.rule])).toEqual([
      ['README.md', 5, RULES.dash],
      ['commit X message', 1, RULES.dash],
      ['README.md in commit X', 5, RULES.dash],
    ]);
  });

  it('holds the push while the work log says so', () => {
    const repo = makeRepo();
    repo.write('WORK.md', 'Setup push waiting for go\n\n# Work\n');
    repo.commit('Add the work log');
    expect(runGuard(repo.dir)).toEqual([{ file: 'WORK.md', line: 1, rule: RULES.hold }]);
    repo.write('WORK.md', 'Status: clear to push\n\n# Work\n');
    repo.commit('Clear the hold');
    expect(runGuard(repo.dir)).toEqual([]);
  });
});

// Publish guard. Run with `npm run guard` before every push.
//
// It looks at three things: the tracked files as they are now, every line added
// by commits that are not on origin yet, and the messages of those commits.
// It prints the file, the line number and the rule. It never prints the text
// that matched, so a secret is not repeated in a log.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const IDENTITY = {
  name: 'CodedVibesX',
  email: '279907569+CodedVibesX@users.noreply.github.com',
};

export const PRIVATE_FILE = 'private-strings.local.txt';
export const HOLD_PHRASE = 'waiting for go';

export const RULES = {
  ignored: 'tracked file matches an ignore rule',
  secret: 'looks like a secret',
  email: 'email that is not a no reply address',
  userPath: 'absolute path into a user folder',
  privateString: 'private string',
  privateMissing: 'private strings file is missing',
  identity: 'commit author or committer is not the project identity',
  dash: 'dash in prose',
  hold: 'hold line is in place',
};

// ----- secrets ---------------------------------------------------------------

const SECRET_PATTERNS = [
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /\bsk-[A-Za-z0-9_-]{16,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxai-[A-Za-z0-9]{20,}/,
  /\bAIza[0-9A-Za-z_-]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  // A value assigned to an upper case name that ends in KEY, TOKEN or SECRET.
  /\b[A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET)\b\s*[:=]\s*["']?[^\s"']+/,
  // A quoted setting such as an api key, token, secret or password with a real value.
  /["'][A-Za-z0-9_]*(?:api[_-]?key|token|secret|password)["']\s*:\s*["'][^"']{8,}["']/i,
];

export function hasSecret(line) {
  return SECRET_PATTERNS.some((re) => re.test(line));
}

// ----- personal details ------------------------------------------------------

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const WINDOWS_USER_PATH = /[A-Za-z]:[\\/]+Users[\\/]/i;
const UNIX_USER_PATH = /(?:^|[^A-Za-z0-9._-])\/(?:Users|home)\/[A-Za-z0-9._-]+/;

/** Returns the rule that a line breaks, or null. */
export function personalRule(line) {
  const emails = line.match(EMAIL) ?? [];
  if (emails.some((address) => !/no-?reply/i.test(address))) return RULES.email;
  if (WINDOWS_USER_PATH.test(line) || UNIX_USER_PATH.test(line)) return RULES.userPath;
  return null;
}

// ----- private strings -------------------------------------------------------

/** One string per line. Blank lines, comments and anything under four characters are skipped. */
export function parsePrivateStrings(text) {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4 && !s.startsWith('#'));
}

/** Whole word match, ignoring case. */
export function privateMatcher(strings) {
  const tests = strings.map((s) => {
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, 'i');
  });
  return (line) => tests.some((re) => re.test(line));
}

// ----- the dash rule ---------------------------------------------------------

const DASH_CHARS = /[‒–—―]/;
const WORD_HYPHEN = /[A-Za-z]-[A-Za-z0-9]|[0-9]-[A-Za-z]/;

function isExemptToken(token) {
  const t = token.replace(/^[("'[]+/, '').replace(/[)"'\].,;:!?]+$/, '');
  if (!t) return false;
  if (t.startsWith('-')) return true; // command flags
  if (/[\\/]/.test(t)) return true; // paths
  if (/^[\w.-]+\.[A-Za-z][A-Za-z0-9]{0,5}$/.test(t)) return true; // file names
  return false;
}

/** Remove the parts of a line that the dash rule does not cover. */
export function stripExempt(line) {
  let s = line.replace(/`[^`]*`/g, ' ');
  s = s.replace(/\]\([^)]*\)/g, '] ');
  s = s.replace(/\bhttps?:\/\/\S+/g, ' ');
  s = s.replace(/\bwww\.\S+/g, ' ');
  return s
    .split(/(\s+)/)
    .map((token) => (isExemptToken(token) ? ' ' : token))
    .join('');
}

const TRAILER = /^[A-Za-z][A-Za-z0-9-]*: \S/;

/** Line numbers, counted from one, of the git trailers at the end of a message. */
function trailerLines(lines) {
  let end = lines.length;
  while (end > 0 && lines[end - 1].trim() === '') end--;
  let start = end;
  while (start > 0 && lines[start - 1].trim() !== '') start--;
  const block = lines.slice(start, end);
  if (start === 0 || block.length === 0 || !block.every((l) => TRAILER.test(l))) return new Set();
  return new Set(block.map((_, i) => start + i + 1));
}

/**
 * Line numbers, counted from one, that break the dash rule.
 * kind is 'markdown' for a prose file or 'message' for a commit message.
 * Exempt: fenced code, YAML frontmatter, text in backticks, URLs, file names,
 * command flags, list markers, table rules, dates and git trailers.
 */
export function dashLines(text, kind) {
  const lines = text.split(/\r?\n/);
  const out = [];
  const trailers = kind === 'message' ? trailerLines(lines) : new Set();
  let inFront = kind === 'markdown' && lines[0] !== undefined && lines[0].trim() === '---';
  let fence = '';
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (inFront) {
      if (i > 0 && raw.trim() === '---') inFront = false;
      continue;
    }
    if (kind === 'markdown') {
      const mark = raw.match(/^\s*(`{3,}|~{3,})/);
      if (mark) {
        if (!fence) fence = mark[1][0];
        else if (mark[1][0] === fence) fence = '';
        continue;
      }
      if (fence) continue;
      if (/^[\s|:-]+$/.test(raw)) continue; // table rules and horizontal rules
    }
    if (trailers.has(i + 1)) continue;
    const s = stripExempt(raw);
    if (DASH_CHARS.test(s) || WORD_HYPHEN.test(s)) out.push(i + 1);
  }
  return out;
}

// ----- scanning --------------------------------------------------------------

/** Rules that apply to one line of any text file. */
export function lineRules(file, line, isPrivate) {
  const out = [];
  if (path.posix.basename(file) !== 'package-lock.json' && hasSecret(line)) out.push(RULES.secret);
  const personal = personalRule(line);
  if (personal) out.push(personal);
  if (isPrivate(line)) out.push(RULES.privateString);
  return out;
}

/** Every finding in one text file. */
export function scanText(file, text, isPrivate) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const rule of lineRules(file, line, isPrivate)) findings.push({ file, line: i + 1, rule });
  });
  if (file.toLowerCase().endsWith('.md')) {
    for (const n of dashLines(text, 'markdown')) findings.push({ file, line: n, rule: RULES.dash });
  }
  return findings;
}

/** Every finding in one commit message. */
export function scanMessage(label, message, isPrivate) {
  const findings = [];
  message.split(/\r?\n/).forEach((line, i) => {
    for (const rule of lineRules(label, line, isPrivate)) findings.push({ file: label, line: i + 1, rule });
  });
  for (const n of dashLines(message, 'message')) findings.push({ file: label, line: n, rule: RULES.dash });
  return findings;
}

/** True when the first line of the work log holds the push. */
export function isHeld(workText) {
  const first = workText.split(/\r?\n/)[0] ?? '';
  return first.toLowerCase().includes(HOLD_PHRASE);
}

/** Added lines from `git show --unified=0` output: file, line number in the new file, text. */
export function parseAddedLines(diff) {
  const out = [];
  let file = '';
  let lineNo = 0;
  for (const raw of diff.split(/\r?\n/)) {
    if (raw.startsWith('+++ ')) {
      const name = raw.slice(4).trim();
      file = name === '/dev/null' ? '' : name.replace(/^b\//, '');
      continue;
    }
    if (raw.startsWith('--- ') || raw.startsWith('diff --git')) continue;
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      lineNo = Number(hunk[1]);
      continue;
    }
    if (raw.startsWith('+') && file) {
      out.push({ file, line: lineNo, text: raw.slice(1) });
      lineNo++;
    }
  }
  return out;
}

export function sameIdentity(name, email) {
  return name === IDENTITY.name && email === IDENTITY.email;
}

// ----- running against the real repo ------------------------------------------

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function gitLines(args, cwd) {
  return git(args, cwd)
    .split(/\r?\n/)
    .filter((s) => s.length > 0);
}

function isBinary(buffer) {
  return buffer.subarray(0, 8000).includes(0);
}

export function runGuard(cwd = process.cwd()) {
  const root = git(['rev-parse', '--show-toplevel'], cwd).trim();
  const findings = [];

  let isPrivate = () => false;
  const privatePath = path.join(root, PRIVATE_FILE);
  if (existsSync(privatePath)) isPrivate = privateMatcher(parsePrivateStrings(readFileSync(privatePath, 'utf8')));
  else findings.push({ file: PRIVATE_FILE, line: 0, rule: RULES.privateMissing });

  for (const file of gitLines(['ls-files', '-ci', '--exclude-standard'], root)) {
    findings.push({ file, line: 0, rule: RULES.ignored });
  }

  for (const file of gitLines(['ls-files'], root)) {
    const full = path.join(root, file);
    if (!existsSync(full)) continue;
    const buffer = readFileSync(full);
    if (isBinary(buffer)) continue;
    findings.push(...scanText(file, buffer.toString('utf8'), isPrivate));
  }

  const workPath = path.join(root, 'WORK.md');
  if (existsSync(workPath) && isHeld(readFileSync(workPath, 'utf8'))) {
    findings.push({ file: 'WORK.md', line: 1, rule: RULES.hold });
  }

  let range = 'HEAD';
  try {
    git(['rev-parse', '--verify', '--quiet', 'origin/main'], root);
    range = 'origin/main..HEAD';
  } catch {
    range = 'HEAD';
  }
  for (const sha of gitLines(['rev-list', '--reverse', range], root)) {
    const short = sha.slice(0, 7);
    const label = `commit ${short} message`;
    const meta = git(['show', '-s', '--format=%an%x00%ae%x00%cn%x00%ce%x00%B', sha], root).split('\0');
    if (!sameIdentity(meta[0], meta[1]) || !sameIdentity(meta[2], meta[3])) {
      findings.push({ file: `commit ${short}`, line: 0, rule: RULES.identity });
    }
    findings.push(...scanMessage(label, (meta[4] ?? '').trimEnd(), isPrivate));

    const added = parseAddedLines(git(['show', '--format=', '--unified=0', '--no-color', '--no-ext-diff', sha], root));
    const byFile = new Map();
    for (const a of added) {
      for (const rule of lineRules(a.file, a.text, isPrivate)) {
        findings.push({ file: `${a.file} in commit ${short}`, line: a.line, rule });
      }
      if (!byFile.has(a.file)) byFile.set(a.file, new Set());
      byFile.get(a.file).add(a.line);
    }
    // The dash rule needs the whole file to know what is code, so read it as it was in that commit.
    for (const [file, lines] of byFile) {
      if (!file.toLowerCase().endsWith('.md')) continue;
      let content;
      try {
        content = git(['show', `${sha}:${file}`], root);
      } catch {
        continue;
      }
      for (const n of dashLines(content, 'markdown')) {
        if (lines.has(n)) findings.push({ file: `${file} in commit ${short}`, line: n, rule: RULES.dash });
      }
    }
  }

  return findings;
}

export function formatFinding(f) {
  return f.line > 0 ? `${f.file}:${f.line}  ${f.rule}` : `${f.file}  ${f.rule}`;
}

function main() {
  let findings;
  try {
    findings = runGuard();
  } catch (error) {
    console.error('Guard could not run, so it fails closed.');
    console.error(error instanceof Error ? error.message.split('\n')[0] : 'unknown error');
    process.exit(2);
  }
  if (findings.length === 0) {
    console.log('Guard passed. Nothing blocks a push.');
    return;
  }
  const seen = new Set();
  for (const f of findings) {
    const text = formatFinding(f);
    if (seen.has(text)) continue;
    seen.add(text);
    console.log(text);
  }
  console.log(`Guard failed: ${seen.size} problem${seen.size === 1 ? '' : 's'}. Do not push.`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

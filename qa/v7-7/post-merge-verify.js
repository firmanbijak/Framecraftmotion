'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const TARGET_SHA = 'a43d85394724caff13e02abba876bae240118fa8';
const TARGET_TREE_SHA = '736196c3b7eae8a89b254bdcecb8fc268271205e';

const EXPECTED_BUNDLED_QA = Object.freeze({
  tests: 47,
  passed: 45,
  failed: 2,
  failures: Object.freeze([
    'merged M21 panel exposes the immutable candidate handoff consumed by M22',
    'module API probe recognizes merged M20-M22 contracts and leaves M24 unspecified'
  ])
});

function execute(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    throw new Error(command + ' ' + args.join(' ') + ' exited with ' + result.status);
  }
  return result.stdout || '';
}

function capture(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  });
  if (result.error) throw result.error;
  const output = (result.stdout || '') + (result.stderr || '');
  if (output) process.stdout.write(output);
  return { status: result.status, output };
}

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

function main() {
  const root = path.resolve(__dirname, '../..');
  const checkedOutHead = execute('git', ['rev-parse', 'HEAD'], { cwd: root }).trim();
  const resolvedTarget = execute('git', ['rev-parse', TARGET_SHA + '^{commit}'], { cwd: root }).trim();
  const resolvedTree = execute('git', ['rev-parse', TARGET_SHA + '^{tree}'], { cwd: root }).trim();

  assert.equal(resolvedTarget, TARGET_SHA, 'the exact merged commit must exist in this checkout');
  assert.equal(resolvedTree, TARGET_TREE_SHA, 'the merged commit tree must match the recorded tree SHA');

  const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', TARGET_SHA, checkedOutHead], {
    cwd: root,
    encoding: 'utf8'
  });
  if (ancestor.error) throw ancestor.error;
  assert.equal(ancestor.status, 0, 'the exact merged commit must be an ancestor of the verification branch');

  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-post-merge-'));
  const worktree = path.join(temporaryRoot, 'merged-tree');
  let worktreeAdded = false;

  try {
    execute('git', ['worktree', 'add', '--detach', worktree, TARGET_SHA], { cwd: root });
    worktreeAdded = true;

    const actualHead = execute('git', ['rev-parse', 'HEAD'], { cwd: worktree }).trim();
    assert.equal(actualHead, TARGET_SHA, 'verification worktree must be the exact merge commit');

    const bundled = capture('node', ['--test', 'qa/v7-7/integration-preflight.test.js'], worktree);
    const summary = bundled.output.match(/# tests (\d+)[\s\S]*?# pass (\d+)[\s\S]*?# fail (\d+)/);
    assert.ok(summary, 'the merge commit bundled QA suite must emit a TAP summary');
    const bundledTests = Number(summary[1]);
    const bundledPassed = Number(summary[2]);
    const bundledFailed = Number(summary[3]);
    const bundledFailures = [...bundled.output.matchAll(/^not ok \d+ - (.+)$/gm)]
      .map(match => match[1])
      .sort();
    assert.equal(bundled.status, 1, 'the pinned historical baseline must exit with its two documented stale assertions');
    assert.deepEqual(
      { tests: bundledTests, passed: bundledPassed, failed: bundledFailed },
      {
        tests: EXPECTED_BUNDLED_QA.tests,
        passed: EXPECTED_BUNDLED_QA.passed,
        failed: EXPECTED_BUNDLED_QA.failed
      },
      'the historical merge-tree QA totals must match the reviewed baseline'
    );
    assert.deepEqual(
      bundledFailures,
      EXPECTED_BUNDLED_QA.failures,
      'only the two reviewed historical M21 assertions may fail'
    );
    process.stdout.write(
      '[INFO] merge-commit bundled QA: ' + bundledPassed + '/' + bundledTests +
      ' passed; ' + bundledFailed + ' documented stale M21 assertions' +
      ' [' + bundledFailures.join('; ') + ']\n'
    );

    for (const file of [
      '.github/workflows/v7-7-integration-preflight.yml',
      'qa/v7-7/integration-preflight.js',
      'qa/v7-7/integration-preflight.test.js',
      'qa/v7-7/post-merge-verify.js'
    ]) {
      fs.copyFileSync(path.join(root, file), path.join(worktree, file));
    }

    execute('node', ['--check', 'qa/v7-7/integration-preflight.js'], { cwd: worktree });
    execute('node', ['--check', 'qa/v7-7/integration-preflight.test.js'], { cwd: worktree });
    execute('node', ['--check', 'qa/v7-7/post-merge-verify.js'], { cwd: worktree });
    execute('node', ['--test', 'qa/v7-7/integration-preflight.test.js'], { cwd: worktree });

    const rebuiltPath = path.join(temporaryRoot, 'rebuilt-dist.html');
    execute('python3', ['tools/assemble-v6-s1.py', '--output', rebuiltPath], { cwd: worktree });

    const rebuilt = fs.readFileSync(rebuiltPath);
    const committed = fs.readFileSync(path.join(worktree, 'dist/index.html'));
    assert.ok(
      rebuilt.equals(committed),
      'official assembler output must be byte-identical to the committed dist (rebuilt=' +
        rebuilt.length + ' bytes sha256=' + sha256(rebuilt) +
        ', committed=' + committed.length + ' bytes sha256=' + sha256(committed) + ')'
    );

    const html = rebuilt.toString('utf8');
    const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
      .map(match => match[1]);
    assert.equal(inlineScripts.length, 1, 'assembled distribution must contain exactly one inline script');

    const inlinePath = path.join(temporaryRoot, 'assembled-inline.js');
    fs.writeFileSync(inlinePath, inlineScripts[0], 'utf8');
    execute('node', ['--check', inlinePath], { cwd: worktree });

    process.stdout.write(
      '[PASS] exact product tree ' + TARGET_SHA +
      ' | tree ' + TARGET_TREE_SHA +
      ' | refreshed QA suite PASS' +
      ' | dist ' + committed.length + ' bytes sha256=' + sha256(committed) +
      ' | inline syntax PASS\n'
    );
  } finally {
    if (worktreeAdded) {
      execute('git', ['worktree', 'remove', '--force', worktree], { cwd: root });
    }
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  process.stderr.write('[FAIL] exact post-merge verification: ' + (error && error.stack ? error.stack : error) + '\n');
  process.exitCode = 1;
}

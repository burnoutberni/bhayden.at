import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

function generate(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), 'bhayden-rss-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const notes = join(cwd, 'src/content/notes');
  mkdirSync(notes, { recursive: true });
  mkdirSync(join(cwd, 'public'));
  for (const [file, text] of Object.entries(files)) writeFileSync(join(notes, file), text);
  const result = spawnSync(process.execPath, [resolve('scripts/generate-rss.mjs')], {
    cwd, encoding: 'utf8',
  });
  return { ...result, feed: join(cwd, 'public/rss.xml') };
}

test('RSS handles quoted fields, special characters, MDX and date ordering', t => {
  const note = `---
title: "News: <A> & B"
summary: 'A "quote"'
slug: older
date: 2025-01-01
---
Private body marker`;
  const { status, stderr, feed } = generate(t, {
    'a.md': note,
    'b.mdx': note.replace('older', 'newer').replace('2025', '2026'),
    'ignore.txt': 'not a note',
  });
  assert.equal(status, 0, stderr);
  const xml = readFileSync(feed, 'utf8');
  assert.match(xml, /<title>News: &lt;A&gt; &amp; B<\/title>/);
  assert.match(xml, /<description>A &quot;quote&quot;<\/description>/);
  assert.match(xml, /<lastBuildDate>Thu, 01 Jan 2026 00:00:00 GMT<\/lastBuildDate>/);
  assert.match(xml, /\/notes\/newer<\/link>.*\/notes\/older<\/link>/s);
  assert.doesNotMatch(xml, /Private body marker/);
});

for (const text of ['No metadata', '---\ntitle: Incomplete\n---']) {
  test(`RSS rejects invalid input: ${text.split('\n')[1] ?? text}`, t => {
    const result = generate(t, { 'broken.md': text });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /frontmatter.*broken\.md/);
  });
}

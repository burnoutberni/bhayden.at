import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { content, media, notesData } from './data.mjs';

const { notes, noteTopics, getNoteBySlug } = notesData;
const { projects, translations } = content;

test('notes have unique URLs, valid metadata and newest-first ordering', () => {
  assert.ok(notes.length);
  assert.equal(new Set(notes.map(note => note.id)).size, notes.length);
  let previous = Infinity;
  for (const note of notes) {
    assert.match(note.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(getNoteBySlug(note.slug), note);
    assert.ok(['de', 'en', 'sv'].includes(note.language), note.slug);
    assert.ok(note.body.trim(), note.slug);
    const date = Date.parse(note.date);
    assert.ok(date <= previous, note.date);
    previous = date;
    for (const topic of note.topics) assert.ok(noteTopics.includes(topic), topic);
  }
  assert.equal(getNoteBySlug('unknown/slug'), undefined);
  assert.equal(noteTopics[0], 'all');
  assert.equal(new Set(noteTopics).size, noteTopics.length);
});

test('projects have distinct anchors and chronological dates', () => {
  assert.ok(projects.length);
  assert.equal(new Set(projects.map(project => project.id)).size, projects.length);
  for (const project of projects) {
    assert.match(project.id, /^\S+$/);
    if (project.endYear) assert.ok(project.startYear <= project.endYear, project.id);
  }
});

test('English and German expose the same translation keys', () => {
  function keys(value) {
    if (typeof value === 'string') return 'string';
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, keys(child)]));
  }
  assert.deepEqual(keys(translations.de), keys(translations.en));
});

test('media queue resolves to published notes and playable local assets', () => {
  const sources = media.getAllNoteMediaSources();
  assert.ok(sources.length);
  for (const source of sources) {
    const note = getNoteBySlug(source.sourceKey);
    assert.ok(note, source.sourceKey);
    assert.equal(source.sourceTitle, note.title);
    assert.equal(source.sourceHref, `/notes/${note.slug}`);
    for (const item of media.getNoteMedia(note.slug)) {
      assert.ok(existsSync(`public${item.src}`), item.src);
      assert.equal(item.waveform?.length, 40, item.src);
      assert.ok(item.waveform.every(n => n >= 0 && n <= 1), item.src);
      assert.equal(Math.max(...item.waveform), 1);
    }
  }
  assert.deepEqual(media.getAllNoteMediaSources({ filter: () => false }), []);
  assert.deepEqual(media.getNoteMedia('unknown/slug'), []);
});

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import puppeteer from 'puppeteer';
import serve from 'serve-handler';
import { content, notesData } from '../data.mjs';

const { notes } = notesData;
const config = JSON.parse(await readFile('prerender.config.json', 'utf8'));
const server = createServer((req, res) => serve(req, res, {
  public: config.source, cleanUrls: ['**', '!/404.html'], directoryListing: false,
}));
let browser, origin;

before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await puppeteer.launch({
    args: process.env.CI && process.platform === 'linux' ? ['--no-sandbox'] : [],
  });
});

after(async () => {
  server.close();
  await browser?.close();
});

async function open(t, path, width = 1280) {
  const context = await browser.createBrowserContext();
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  // Capture the parsed HTML before deferred module scripts can replace it.
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive') {
        window.staticHeading = document.querySelector('main h1');
      }
    });
  });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.setViewport({ width, height: 900 });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin === origin || url.protocol === 'data:') return request.continue();
    return request.abort();
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  t.after(() => assert.deepEqual(errors, []));
  const response = await page.goto(origin + path);
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => localStorage.getItem('language') !== null);
  return page;
}

const headings = {
  en: {
    '/': 'Bernhard Hayden',
    '/work': content.translations.en.work.title,
    '/archive': content.translations.en.archive.title,
    '/notes': content.translations.en.notes.title,
    '/about': content.translations.en.about.whoIAm,
    '/contact': content.translations.en.contact.title,
    '/imprint': content.translations.en.imprint.title,
    '/404.html': 'Page not found',
  },
  de: {
    '/': 'Bernhard Hayden',
    '/work': content.translations.de.work.title,
    '/archive': content.translations.de.archive.title,
    '/notes': content.translations.de.notes.title,
    '/about': content.translations.de.about.whoIAm,
    '/contact': content.translations.de.contact.title,
    '/imprint': content.translations.de.imprint.title,
  },
};

const basePaths = [...config.include, ...notes.map(n => `/notes/${n.slug}`)];
const localizedPaths = ['en', 'de'].flatMap(lang =>
  basePaths.map(path => (path === '/' ? `/${lang}` : `/${lang}${path}`)),
);

for (const path of [...basePaths, ...localizedPaths, '/404.html']) {
  const langMatch = path.match(/^\/(en|de)(?:\/|$)/);
  const expectedLang = langMatch ? langMatch[1] : 'en';
  const canonicalPath = path.replace(/^\/(en|de)(?=\/|$)/, '') || '/';

  test(`prerendered ${path}`, async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    await page.setJavaScriptEnabled(false);
    const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    assert.equal(await page.$eval('html', el => el.lang), expectedLang);
    const heading = await page.$eval('#root[data-prerendered="true"] main h1', el => el.textContent.trim());
    const note = notes.find(n => `/notes/${n.slug}` === canonicalPath);
    assert.equal(heading, note?.title ?? headings[expectedLang][canonicalPath]);
    if (note) {
      assert.ok(await page.$('main article :is(p.text-base-custom, h2, ul, ol, figure, blockquote, pre)'), 'Missing rendered note body');
    }
    if (path === '/404.html') assert.ok(await page.$('main a[href="/"]'));
  });

  test(`hydration reuses the rendered heading on ${path}`, async t => {
    const page = await open(t, path);
    // Lazy routes may still be hydrating after the navigation becomes interactive.
    await page.waitForNetworkIdle({ idleTime: 150 });
    assert.equal(await page.$eval('html', el => el.lang), expectedLang);
    assert.ok(await page.evaluate(() => window.staticHeading?.isConnected));
  });
}

test('published RSS is valid XML and matches the notes index', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  const xml = await readFile(`${config.source}/rss.xml`, 'utf8');
  const items = await page.evaluate(text => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw Error(doc.querySelector('parsererror').textContent);
    return Array.from(doc.querySelectorAll('rss > channel > item'), item => {
      const field = name => item.querySelector(name).textContent;
      return [field('title'), field('link'), field('description'), field('pubDate')];
    });
  }, xml);
  assert.deepEqual(items, notes.map(n => [
    n.title, `https://bhayden.at/notes/${n.slug}`, n.summary, new Date(n.date).toUTCString(),
  ]));
});

test('language and theme controls persist across reloads', async t => {
  const page = await open(t, '/about');
  await page.click('nav button[aria-label="Toggle theme"]');
  await page.click('nav button[aria-pressed="false"]');
  await page.waitForFunction(() => localStorage.language === 'de' && localStorage.theme === 'dark');
  await page.reload();
  await page.waitForSelector('html[lang="de"][data-theme="dark"] nav button[aria-label="Theme umschalten"]');
  await page.waitForSelector('main h1');
  assert.equal(await page.$eval('main h1', el => el.textContent), content.translations.de.about.whoIAm);
  assert.ok(await page.evaluate(() => window.staticHeading?.isConnected));
});

for (const width of [1280, 390]) {
  test(`About pins the portraits, then releases the page (${width}px)`, async t => {
    const page = await open(t, '/about', width);
    await page.waitForSelector('#about-hero figure');
    await page.evaluate(() => document.fonts.ready);
    const scroll = y => page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), y);
    const portraitTop = () => page.$eval('figure', el => el.getBoundingClientRect().top);
    const waitForPortraitStack = expected => page.waitForFunction(state => {
      const frame = document.querySelector('#about-hero figure > div').getBoundingClientRect();
      const [first, second] = Array.from(
        document.querySelectorAll('#about-hero figure img'),
        img => img.getBoundingClientRect(),
      );
      const near = (a, b) => Math.abs(a - b) < 1;
      if (state === 0) {
        return near(first.left, frame.left) && near(first.top, frame.top)
          && near(second.left - frame.left, 8) && near(second.top - frame.top, 8);
      }
      return first.bottom <= frame.top + 1
        && near(second.left, frame.left) && near(second.top, frame.top);
    }, {}, expected);
    await waitForPortraitStack(0);
    const initial = await portraitTop();
    await scroll(150);
    const pinned = await portraitTop();
    assert.ok(pinned < initial && pinned >= await page.$eval('header', el => el.offsetHeight));
    await scroll(380);
    await page.waitForSelector('figcaption a[href="http://marlenelandu.co.uk/"]');
    await waitForPortraitStack(1);
    assert.equal(await portraitTop(), pinned);
    assert.equal(await page.$eval('header', el => el.style.borderBottomColor), 'transparent');
    await scroll(700);
    await page.waitForFunction(() => document.querySelector('header').style.borderBottomColor !== 'transparent');
    assert.ok(await portraitTop() < pinned);
    await scroll(0);
    await page.waitForFunction(() => document.querySelector('figcaption').textContent.includes('Lena Holzerbauer'));
    await waitForPortraitStack(0);

    const downloads = await page.$$eval('main a[download]', async links => Promise.all(links.map(async link => {
      const preview = link.querySelector('img');
      preview.loading = 'eager';
      await preview.decode();
      return link.pathname;
    })));
    assert.deepEqual(downloads, ['/static/portrait.jpg', '/static/portrait-marlene-landu.jpg']);
  });
}

test('work combines status and type filters while ignoring an invalid topic', async t => {
  const page = await open(t, '/work?status=current&type=tool&topic=unknown-topic');
  const expected = content.projects.filter(p => p.status === 'current' && p.type === 'tool');
  await page.waitForFunction(count => document.querySelectorAll('main article').length === count, {}, expected.length);
  const ids = await page.$$eval('main article', cards => cards.map(card => card.id));
  assert.deepEqual(ids.sort(), expected.map(p => p.id).sort());
});

test('Archive keeps its topic filter when switching languages', async t => {
  const page = await open(t, '/en/archive');
  const entries = 'main [id^="project-"]';
  const ids = () => page.$$eval(entries, cards => cards.map(card => card.id));
  const all = await ids();
  await page.click(`${entries} button:last-child`);
  await page.waitForFunction((selector, count) => document.querySelectorAll(selector).length < count, {}, entries, all.length);
  const filtered = await ids();
  assert.ok(filtered.length > 0);

  await page.click('nav button[aria-pressed="false"]');
  await page.waitForFunction(title => location.pathname === '/de/archive'
    && document.querySelector('main h1')?.textContent === title, {}, headings.de['/archive']);
  assert.deepEqual(await ids(), filtered);
});

for (const path of ['/work/', '/de/work']) {
  test(`mobile menu closes and focuses main when reselecting ${path}`, async t => {
    const page = await open(t, path, 390);
    assert.equal(new URL(page.url()).pathname, path);
    const menu = 'button[aria-controls="mobile-navigation"]';
    await page.click(menu);
    const current = await page.waitForSelector('#mobile-navigation a[aria-current="page"]');
    await current.focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${menu}[aria-expanded="false"]`);
    assert.equal(new URL(page.url()).pathname, path.replace(/\/$/, ''));
    assert.ok(await page.$('main:focus'));
  });
}

test('mobile menu keeps keyboard focus when switching languages', async t => {
  const page = await open(t, '/en/work', 390);
  const menu = 'button[aria-controls="mobile-navigation"]';
  await page.focus(menu);
  await page.keyboard.press('Enter');
  const german = await page.waitForSelector('#mobile-navigation button[aria-pressed="false"]', { visible: true });
  await german.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => location.pathname === '/de/work' && document.documentElement.lang === 'de');
  assert.equal(await page.$eval(menu, el => el.getAttribute('aria-expanded')), 'true');
  assert.ok(await german.evaluate(el => el === document.activeElement && el.getAttribute('aria-pressed') === 'true'));

  await page.click('#mobile-navigation a[href="/de/notes"]');
  await page.waitForSelector(`${menu}[aria-expanded="false"]`);
  assert.equal(new URL(page.url()).pathname, '/de/notes');
});

test('mobile menu navigates and closes on route change', async t => {
  const page = await open(t, '/', 390);
  const menu = 'button[aria-controls="mobile-navigation"]';
  await page.click(menu);
  await page.waitForSelector(`${menu}[aria-expanded="true"]`);
  await page.click('#mobile-navigation a[href="/notes"]');
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Notes');
  await page.waitForSelector(`${menu}[aria-expanded="false"]`);
  assert.equal(new URL(page.url()).pathname, '/notes');
  assert.equal(await page.$('#mobile-navigation'), null);
});

async function expandPlayer(page) {
  await page.locator('.mobile-media-video-open').click();
  await page.waitForSelector('.mobile-media-handle', { visible: true });
  await page.waitForFunction(() => document.body.style.overflow === 'hidden');
}

async function expectDocked(page) {
  await page.waitForSelector('.mobile-media-video-open', { visible: true });
  await page.waitForFunction(() => document.body.style.overflow !== 'hidden');
  assert.equal(await page.$('.mobile-media-backdrop'), null);
}

test('mobile player starts docked on a first visit', async t => {
  const page = await open(t, '/', 390);
  await expectDocked(page);
  assert.equal(await page.$('.note-media-player-desktop'), null);
});

test('desktop uses its own player without the mobile overlay or reserved space', async t => {
  const page = await open(t, '/');
  await page.waitForSelector('.note-media-player-desktop');
  assert.equal(await page.$('.mobile-media-overlay'), null);
  assert.equal(await page.$('body.has-mobile-media-player'), null);
});

test('following the expanded player’s source link docks it and restores scrolling', async t => {
  const page = await open(t, '/', 390);
  await expandPlayer(page);
  const source = '.mobile-media-summary a';
  const href = await page.$eval(source, link => link.href);
  await page.locator(source).click();
  await page.waitForSelector('main article');
  assert.equal(page.url(), href);
  await expectDocked(page);
});

test('back navigation during a drag lets the player reopen at the top', async t => {
  const page = await open(t, '/', 390);
  await page.click('[aria-controls="mobile-navigation"]');
  await page.locator('#mobile-navigation a[href="/notes"]').click();
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Notes');
  await expandPlayer(page);

  await page.hover('.mobile-media-handle');
  await page.mouse.down();
  await page.mouse.move(195, 140);
  await page.waitForFunction(() => document.querySelector('.mobile-media-sheet').getBoundingClientRect().top > 80);
  // Navigate before pointerup so the drag handler cannot reset the offset first.
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/');
  await expectDocked(page);
  await page.mouse.up();
  await expandPlayer(page);
  await page.waitForFunction(() => document.querySelector('.mobile-media-sheet').getBoundingClientRect().top === 0);
});

test('filter deep links, resetting filters and reading a note', async t => {
  const page = await open(t, '/notes?topic=urbanism&language=sv');
  await page.waitForFunction(() => !document.querySelector('main article'));
  await page.locator('[data-sticky-filters] button::-p-text(all languages)').click();
  const link = 'main article a[href="/notes/taborstrasse-jetzt-mitreden"]';
  await page.waitForSelector(link);
  assert.equal((await page.$$('main article')).length, 1);
  await page.click('main article button[aria-pressed="true"]');
  await page.waitForFunction(count => document.querySelectorAll('main article').length === count, {}, notes.length);
  await page.click(link);
  await page.waitForSelector('main article p a');
  assert.equal(await page.$eval('main h1', el => el.textContent), notesData.getNoteBySlug('taborstrasse-jetzt-mitreden').title);
});

async function openWithInterceptor(t, path, shouldBlock) {
  const context = await browser.createBrowserContext();
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.setViewport({ width: 1280, height: 900 });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.protocol !== 'data:') return request.abort();
    if (shouldBlock(url)) return request.abort('failed');
    return request.continue();
  });
  const response = await page.goto(origin + path);
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => localStorage.getItem('language') !== null);
  return page;
}

test('failed note chunk on direct visit shows note error fallback and recovers on reload', async t => {
  const slug = 'wikimania-2026';
  const note = notesData.getNoteBySlug(slug);
  const isNoteChunk = url => url.pathname.includes(slug) && url.pathname.endsWith('.js');
  let blockNote = true;
  const page = await openWithInterceptor(
    t,
    `/notes/${slug}`,
    url => blockNote && isNoteChunk(url),
  );

  await page.waitForSelector('main article [role="alert"]');
  assert.ok(await page.$('header nav'), 'Navigation should remain visible');
  assert.ok(await page.$('footer'), 'Footer should remain visible');
  assert.equal(await page.$eval('main h1', el => el.textContent.trim()), note.title);
  assert.equal(
    await page.$eval('main article [role="alert"] h2', el => el.textContent.trim()),
    content.translations.en.errors.noteLoadTitle,
  );

  const recoveryErrors = [];
  page.on('pageerror', error => recoveryErrors.push(error.message));
  await page.evaluate(() => localStorage.removeItem('language'));

  blockNote = false;
  await Promise.all([
    page.waitForNavigation(),
    page.waitForResponse(res => isNoteChunk(new URL(res.url())) && res.status() === 200),
    page.click('main article [role="alert"] button'),
  ]);
  await page.waitForFunction(() => localStorage.getItem('language') !== null);
  await page.waitForNetworkIdle({ idleTime: 150 });
  assert.deepEqual(recoveryErrors, []);
  await page.waitForSelector('main article p.text-base-custom');
  assert.equal(await page.$('main article [role="alert"]'), null);
});

test('failed note chunk on client-side navigation keeps shell and resets on route change', async t => {
  const slug = 'wikimania-2026';
  const note = notesData.getNoteBySlug(slug);
  const page = await openWithInterceptor(
    t,
    '/notes',
    url => url.pathname.includes(slug) && url.pathname.endsWith('.js'),
  );

  await page.click(`main article a[href="/notes/${slug}"]`);
  await page.waitForSelector('main article [role="alert"]');
  assert.ok(await page.$('header nav'), 'Navigation should remain visible');
  assert.equal(await page.$eval('main h1', el => el.textContent.trim()), note.title);

  await page.click('header nav a[href="/notes"]');
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Notes');
  assert.equal(await page.$('[role="alert"]'), null);
});

test('failed lazy route chunk shows route error fallback and resets on navigation', async t => {
  const page = await openWithInterceptor(
    t,
    '/',
    url => /\/assets\/About-[^/]+\.js$/.test(url.pathname),
  );

  await page.click('header nav a[href="/about"]');
  await page.waitForSelector('main [role="alert"]');
  assert.ok(await page.$('header nav'), 'Navigation should remain visible');
  assert.ok(await page.$('footer'), 'Footer should remain visible');
  assert.equal(
    await page.$eval('main [role="alert"] h1', el => el.textContent.trim()),
    content.translations.en.errors.pageLoadTitle,
  );

  await page.click('main [role="alert"] a[href="/"]');
  await page.waitForFunction(() => document.querySelector('main h1')?.textContent === 'Bernhard Hayden');
  assert.equal(await page.$('[role="alert"]'), null);
});

test('localized /de and /en routes preserve prefix across navigation and language toggle', async t => {
  const page = await open(t, '/de');
  assert.equal(await page.$eval('html', el => el.lang), 'de');
  assert.equal(await page.$eval('header nav a[href="/de/notes"]', el => el.textContent.trim()), content.translations.de.nav.notes);

  await page.click('header nav a[href="/de/notes"]');
  await page.waitForFunction(
    expected => new URL(location.href).pathname === '/de/notes'
      && document.querySelector('main h1')?.textContent.trim() === expected,
    {},
    content.translations.de.notes.title,
  );

  const noteSlug = 'wikimania-2026';
  await page.locator(`main article a[href="/de/notes/${noteSlug}"]`).click({ offset: { x: 16, y: 16 } });
  await page.waitForFunction(
    (slug, expectedTitle) => new URL(location.href).pathname === `/de/notes/${slug}`
      && document.querySelector('main h1')?.textContent.trim() === expectedTitle,
    {},
    noteSlug,
    notesData.getNoteBySlug(noteSlug).title,
  );

  // Toggling to EN on a prefixed route updates the URL prefix to /en while keeping the page.
  await page.click('nav button[aria-pressed="false"]');
  await page.waitForFunction(
    slug => new URL(location.href).pathname === `/en/notes/${slug}`
      && document.documentElement.lang === 'en'
      && localStorage.getItem('language') === 'en',
    {},
    noteSlug,
  );
  assert.equal(await page.$eval('header nav a[href="/en/notes"]', el => el.textContent.trim()), content.translations.en.nav.notes);
});

test('explicit /en or /de URL overrides stored language preference', async t => {
  const page = await open(t, '/de/about');
  assert.equal(await page.evaluate(() => localStorage.getItem('language')), 'de');

  const response = await page.goto(`${origin}/en/about`);
  assert.equal(response.status(), 200);
  await page.waitForSelector('html[lang="en"]');
  await page.waitForFunction(() => localStorage.getItem('language') === 'en');
  assert.equal(await page.$eval('main h1', el => el.textContent.trim()), content.translations.en.about.whoIAm);
  assert.equal(await page.evaluate(() => localStorage.getItem('language')), 'en');
});

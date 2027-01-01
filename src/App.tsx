import { Suspense, lazy, useEffect } from 'react';
import { Link, Routes, Route, useLocation } from 'react-router';
import { ThemeProvider } from '@/hooks/useTheme';
import { LanguageProvider, useLanguage } from '@/hooks/useLanguage';
import { MediaQueueProvider } from '@/hooks/useMediaQueue';
import { SUPPORTED_LANGS, stripLangPrefix } from '@/lib/i18nRouting';
import ErrorBoundary from '@/components/ErrorBoundary';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import DesktopMediaOverlay from '@/components/DesktopMediaOverlay';
import MobileMediaOverlay from '@/components/MobileMediaOverlay';
import Home from '@/pages/Home';

const Work = lazy(() => import('@/pages/Work'));
const Archive = lazy(() => import('@/pages/Archive'));
const Notes = lazy(() => import('@/pages/Notes'));
const NoteDetail = lazy(() => import('@/pages/NoteDetail'));
const About = lazy(() => import('@/pages/About'));
const Contact = lazy(() => import('@/pages/Contact'));
const Imprint = lazy(() => import('@/pages/Imprint'));
const NotFound = lazy(() => import('@/pages/NotFound'));

const ACCENT = {
  coral: 'var(--color-accent-coral)',
  lime: 'var(--color-accent-lime)',
  cyan: 'var(--color-accent-cyan)',
} as const;

function getPageAccent(pathname: string) {
  const canonicalPath = stripLangPrefix(pathname);
  if (canonicalPath.startsWith('/notes')) return ACCENT.coral;
  if (canonicalPath === '/archive' || canonicalPath === '/about' || canonicalPath === '/contact' || canonicalPath === '/imprint') return ACCENT.cyan;
  return ACCENT.lime;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const canonicalPath = stripLangPrefix(pathname);

  useEffect(() => {
    if (hash) {
      const targetId = decodeURIComponent(hash.replace('#', ''));
      requestAnimationFrame(() => {
        const target = document.getElementById(targetId);
        if (target) {
          const header = document.querySelector('header');
          const stickyFilters = document.querySelector('[data-sticky-filters="true"]');
          const headerHeight = header ? header.getBoundingClientRect().height : 0;
          const filtersHeight = stickyFilters ? stickyFilters.getBoundingClientRect().height : 0;
          const offset = headerHeight + filtersHeight + 16;
          const targetTop = target.getBoundingClientRect().top + window.scrollY;

          window.scrollTo({
            top: Math.max(targetTop - offset, 0),
            behavior: 'auto',
          });
        }
      });
      return;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });

    requestAnimationFrame(() => {
      const main = document.getElementById('main-content');
      if (main) {
        main.focus();
      }
    });
  }, [canonicalPath, hash]);

  return null;
}

function RouteErrorFallback() {
  const { t, localizePath } = useLanguage();

  return (
    <div className="pt-20 px-6 py-16" role="alert">
      <div className="max-w-[800px] mx-auto">
        <h1 className="font-serif text-3xl-custom mb-4" style={{ color: 'var(--color-ink)' }}>
          {t.errors.pageLoadTitle}
        </h1>
        <p className="font-grotesk text-base-custom mb-6" style={{ color: 'var(--color-ink-muted)' }}>
          {t.errors.pageLoadMessage}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="pill-button"
          >
            {t.errors.reload}
          </button>
          <Link
            to={localizePath('/')}
            className="font-grotesk text-sm-custom inline-flex items-center link-with-arrow"
            style={{ color: 'var(--color-page-accent)', textUnderlineOffset: '4px' }}
          >
            <span className="link-arrow link-arrow-left" aria-hidden="true">←</span>
            <span className="link-label">{t.errors.backToHome}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

const pageRoutes = (
  <>
    <Route index element={<Home />} />
    <Route path="work" element={<Work />} />
    <Route path="archive" element={<Archive />} />
    <Route path="notes" element={<Notes />} />
    <Route path="notes/:slug" element={<NoteDetail />} />
    <Route path="about" element={<About />} />
    <Route path="contact" element={<Contact />} />
    <Route path="imprint" element={<Imprint />} />
  </>
);

export default function App() {
  const { pathname } = useLocation();
  const pageAccent = getPageAccent(pathname);
  const isLimeAccent = pageAccent === ACCENT.lime;

  return (
    <ThemeProvider>
      <LanguageProvider>
        <MediaQueueProvider>
          <div
            className="min-h-screen"
            style={{
              backgroundColor: 'var(--color-cream)',
              color: 'var(--color-ink)',
              ['--color-page-accent' as string]: pageAccent,
              ['--accent-highlight-fg' as string]: isLimeAccent ? 'var(--color-dark-void)' : 'var(--color-page-accent)',
              ['--accent-highlight-bg' as string]: isLimeAccent ? 'var(--color-page-accent)' : 'transparent',
              ['--accent-highlight-padding' as string]: '0',
              ['--accent-highlight-icon-padding' as string]: '0',
              ['--highlight-invert-hover-bg' as string]: isLimeAccent ? 'var(--color-dark-void)' : 'transparent',
              ['--highlight-invert-hover-fg' as string]: isLimeAccent ? ACCENT.lime : 'var(--accent-highlight-fg)',
              ['--note-media-launcher-played-segment' as string]: isLimeAccent ? 'color-mix(in srgb, var(--color-dark-void) 68%, var(--color-page-accent) 32%)' : '#ffffff',
            }}
          >
            <ScrollToTop />
            <a
              href="#main-content"
              className="skip-link"
            >
              Skip to main content
            </a>
            <Navigation />
            <main id="main-content" tabIndex={-1}>
              <ErrorBoundary key={stripLangPrefix(pathname)} resetKey={pathname} fallback={<RouteErrorFallback />}>
                <Suspense
                  fallback={
                    <div className="px-6 py-16">
                      <div className="max-w-[800px] mx-auto font-grotesk text-sm-custom" style={{ color: 'var(--color-ink-muted)' }}>
                        Loading...
                      </div>
                    </div>
                  }
                >
                  <Routes>
                    <Route path="/">{pageRoutes}</Route>
                    {SUPPORTED_LANGS.map((langPrefix) => (
                      <Route key={langPrefix} path={`/${langPrefix}`}>
                        {pageRoutes}
                      </Route>
                    ))}
                    <Route path="/404.html" element={<NotFound />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </main>
            <Footer />
            <DesktopMediaOverlay />
            <MobileMediaOverlay />
          </div>
        </MediaQueueProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

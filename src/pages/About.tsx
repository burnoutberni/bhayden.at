import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useLanguage } from '@/hooks/useLanguage';
import { bioData, projects } from '@/data/content';
import { getPressEmail, getPressMailto } from '@/lib/utils';
import { contentImage } from '@/lib/contentImage';
import NewsletterSignup from '@/components/NewsletterSignup';

const portraits = [
  { src: '/static/portrait.jpg', photographer: 'Lena Holzerbauer', website: null, position: 'center' },
  { src: '/static/portrait-marlene-landu.jpg', photographer: 'Marlene Landu', website: 'http://marlenelandu.co.uk/', position: 'center 20%' },
];

const portraitFrame = {
  border: '2px solid var(--color-border-brutalist)',
  borderRadius: 'var(--radius-sharp)',
};

function PortraitCredit({ portrait, label }: { portrait: typeof portraits[number]; label: string }) {
  const { lang } = useLanguage();
  return (
    <span className="font-mono text-xs-custom" style={{ color: 'var(--color-ink-muted)' }}>
      {label}{' '}
      {portrait.website ? (
        <a href={portrait.website} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          {portrait.photographer}
        </a>
      ) : portrait.photographer},{' '}
      <a
        href={`https://creativecommons.org/licenses/by-sa/4.0/deed.${lang === 'de' ? 'de' : 'en'}`}
        target="_blank"
        rel="noopener noreferrer"
        className="transition-opacity hover:opacity-70"
      >
        CC BY-SA 4.0
      </a>
    </span>
  );
}

export default function About() {
  const content = useRef<HTMLDivElement>(null);
  const scrollSpace = useRef<HTMLDivElement>(null);
  const [activePortrait, setActivePortrait] = useState(0);

  useLayoutEffect(() => {
    const page = content.current;
    const container = page?.parentElement;
    const header = document.querySelector('header');
    const hero = page?.querySelector<HTMLElement>('#about-hero');
    const intro = hero?.firstElementChild;
    const space = scrollSpace.current;
    if (!page || !container || !hero || !(intro instanceof HTMLElement) || !space || portraits.length < 2) return;

    let start = 0;
    let distance = 0;
    const updatePortrait = () => {
      const progress = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
      setActivePortrait(Math.round(progress * (portraits.length - 1)));
    };
    const measure = () => {
      // Center the intro below the navbar, keeping its top visible on short screens.
      const navHeight = header?.offsetHeight ?? 0;
      const centered = navHeight + (window.innerHeight - navHeight - intro.offsetHeight) / 2;
      const top = Math.max(navHeight + 8, centered) - intro.offsetTop;
      page.style.top = `${top}px`;
      const padding = parseFloat(getComputedStyle(container).paddingTop);
      start = container.getBoundingClientRect().top + window.scrollY + padding - top;
      distance = space.offsetHeight;
      updatePortrait();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    observer.observe(intro);
    observer.observe(space);
    measure();
    window.addEventListener('scroll', updatePortrait, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', updatePortrait);
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div className="pt-20">
      <div id="about-content" ref={content} className="sticky">
        <AboutContent activePortrait={activePortrait} />
      </div>
      <div ref={scrollSpace} style={{ height: `${45 * (portraits.length - 1)}svh` }} aria-hidden="true" />
    </div>
  );
}

function AboutContent({ activePortrait }: { activePortrait: number }) {
  const { lang, localizePath, t } = useLanguage();
  const pressEmail = getPressEmail();
  const pressMailto = getPressMailto();
  const bio = bioData;
  const careItems = t.about.careItems;
  const pressTopics = useMemo(
    () => Array.from(new Set(projects.flatMap((project) => project.topics)))
      .sort((a, b) => a.localeCompare(b, 'en')),
    []
  );

  return (
    <>
      {/* Hero / Portrait Section */}
      <section id="about-hero" className="min-h-svh flex items-center px-6 py-12 md:py-20">
        <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          {/* Portrait */}
          <figure>
            <div
              className="relative aspect-square"
              style={{ clipPath: 'inset(0 -8px -8px 0)' }}
            >
              {portraits.map((portrait, index) => (
                <img
                  key={portrait.src}
                  {...contentImage(portrait.src)}
                  alt={t.about.press.portraitAlt}
                  aria-hidden={index !== activePortrait}
                  className="absolute inset-0 w-full h-full object-cover motion-safe:transition-transform motion-safe:duration-500"
                  style={{
                    ...portraitFrame,
                    zIndex: portraits.length - index,
                    visibility: index > activePortrait + 1 ? 'hidden' : 'visible',
                    transform: index < activePortrait
                      ? 'translateY(-100%)'
                      : index === activePortrait ? 'none' : 'translate(8px, 8px)',
                    objectPosition: portrait.position,
                  }}
                />
              ))}
            </div>
            <figcaption className="flex justify-between gap-3 mt-5 font-mono text-xs-custom" aria-live="polite">
              <PortraitCredit portrait={portraits[activePortrait]} label={t.about.press.portraitLabel} />
              <span className="whitespace-nowrap">{activePortrait + 1} / {portraits.length}</span>
            </figcaption>
          </figure>

          {/* Bio Header */}
          <div>
            <h1 className="font-serif text-3xl-custom mb-2" style={{ color: 'var(--color-ink)' }}>
              {t.about.whoIAm}
            </h1>
            <div className="w-16 h-0.5 mb-4" style={{ backgroundColor: 'var(--color-page-accent)' }} />
            <p className="font-grotesk text-lg-custom mb-8" style={{ color: 'var(--color-ink-muted)' }}>
              {t.about.subtitle}
            </p>

            {/* Bio Narrative */}
            <div className="max-w-[700px]">
              <p className="font-grotesk text-base-custom leading-relaxed mb-6" style={{ color: 'var(--color-ink)' }}>
                {t.about.bio}
              </p>
              <p className="font-grotesk text-base-custom leading-relaxed" style={{ color: 'var(--color-ink-muted)' }}>
                {t.about.dayjob}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What I Care About */}
      <section className="px-6 py-16 md:py-24" style={{ borderTop: '1px solid var(--color-border-brutalist)' }}>
        <div className="max-w-[1200px] mx-auto">
          <h2 className="font-serif text-3xl-custom mb-12" style={{ color: 'var(--color-ink)' }}>
            {t.about.whatICareAbout}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {careItems.map((item, i) => (
              <div
                key={i}
                className="p-6 transition-all duration-300 hover:-translate-y-0.5"
                style={{
                  backgroundColor: 'var(--color-editor-bg)',
                  border: '2px solid var(--color-border-brutalist)',
                  borderRadius: 'var(--radius-soft)',
                }}
              >
                <h3 className="font-grotesk text-xl-custom font-medium mb-2" style={{ color: 'var(--color-ink)' }}>
                  {item.title}
                </h3>
                <p className="font-grotesk text-sm-custom" style={{ color: 'var(--color-ink-muted)' }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Press / Speaking */}
      <section className="px-6 py-16 md:py-24" style={{ borderTop: '1px solid var(--color-border-brutalist)' }}>
        <div className="max-w-[800px] mx-auto">
          <h2 className="font-serif text-2xl-custom mb-8" style={{ color: 'var(--color-ink)' }}>
            {t.about.press.title}
          </h2>

          {/* Short Bio */}
          <div className="mb-8">
            <h3 className="font-grotesk text-sm-custom uppercase tracking-widest mb-3" style={{ color: 'var(--color-ink-muted)' }}>
              {t.about.press.shortBio}
            </h3>
            <div
              className="p-5"
              style={{
                backgroundColor: 'var(--color-editor-bg)',
                borderRadius: 'var(--radius-soft)',
                border: '1px solid var(--color-border-brutalist)',
              }}
            >
              <p className="font-grotesk text-sm-custom" style={{ color: 'var(--color-ink)' }}>
                {lang === 'de' ? bio.shortDe : bio.short}
              </p>
            </div>
          </div>

          {/* Medium Bio */}
          <div className="mb-8">
            <h3 className="font-grotesk text-sm-custom uppercase tracking-widest mb-3" style={{ color: 'var(--color-ink-muted)' }}>
              {t.about.press.mediumBio}
            </h3>
            <div
              className="p-5"
              style={{
                backgroundColor: 'var(--color-editor-bg)',
                borderRadius: 'var(--radius-soft)',
                border: '1px solid var(--color-border-brutalist)',
              }}
            >
              <p className="font-grotesk text-sm-custom whitespace-pre-line" style={{ color: 'var(--color-ink)' }}>
                {lang === 'de' ? bio.mediumDe : bio.medium}
              </p>
            </div>
          </div>

          {/* Topics */}
          <div className="mb-8">
            <h3 className="font-grotesk text-sm-custom uppercase tracking-widest mb-3" style={{ color: 'var(--color-ink-muted)' }}>
              {t.about.press.topics}
            </h3>
            <div className="flex flex-wrap gap-2">
              {pressTopics.map((topic) => (
                <Link
                  key={topic}
                  to={localizePath(`/work?topic=${encodeURIComponent(topic)}`)}
                  className="pill-badge pill-badge-contextual"
                  style={{
                    ['--badge-hover-bg' as string]: 'var(--color-page-accent)',
                  }}
                >
                  {topic}
                </Link>
              ))}
            </div>
          </div>

          {/* Contact */}
          <div>
            {portraits.map((portrait, index) => (
              <div key={portrait.src} className="relative mb-4 flex min-h-20 flex-col justify-center gap-1 pl-24">
                <a
                  href={portrait.src}
                  download={`bernhard-hayden-${portrait.src.split('/').pop()}`}
                  className="w-fit font-grotesk text-sm-custom transition-colors hover:underline"
                  style={{ color: 'var(--color-page-accent)', textUnderlineOffset: '3px' }}
                >
                  <img
                    {...contentImage(portrait.src)}
                    alt=""
                    loading="lazy"
                    className="absolute left-0 top-1/2 size-20 -translate-y-1/2 object-cover"
                    style={{ ...portraitFrame, objectPosition: portrait.position }}
                  />
                  {t.about.press.downloadPortrait} {index + 1}
                </a>
                <PortraitCredit portrait={portrait} label={t.about.press.copyrightLabel} />
              </div>
            ))}
            <p className="font-grotesk text-sm-custom" style={{ color: 'var(--color-ink)' }}>
              {t.about.press.contact}{' '}
              <a
                href={pressMailto}
                className="transition-colors hover:underline"
                style={{ color: 'var(--color-page-accent)', textUnderlineOffset: '3px' }}
              >
                {pressEmail}
              </a>
            </p>
          </div>
        </div>
      </section>
      <NewsletterSignup />
    </>
  );
}

import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import { projects } from '@/data/content';
import { useLanguage } from '@/hooks/useLanguage';
import { getProjectCardColors } from '@/lib/projectCardColors';
import ExternalLink from './ExternalLink';

const featured = projects.flatMap((project) => project.showcase
  ? [{ ...project, showcase: project.showcase, colors: getProjectCardColors(project.type) }]
  : []);
// Scrolling advances the animation. Crossing a stop triggers a whole-panel slide.
let duration = 0;
const stops = featured.map(({ showcase }) => {
  const start = duration;
  const hold = showcase.animation ? 0.85 : 0.55;
  duration += hold;
  return { start, hold };
});

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function Showcase() {
  const { lang } = useLanguage();
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!featured.length) return;
    const root = section.current!;
    const viewport = frame.current!;
    const row = track.current!;
    const panels = Array.from(row.querySelectorAll('article'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const players = new Map<number, AnimationItem>();
    let pinned = false;
    let disposed = false;
    let loading = false;
    let lastTime = -1;

    function render() {
      if (!pinned) return;
      const time = -root.getBoundingClientRect().top / viewport.offsetHeight;
      root.toggleAttribute('data-active', time >= -0.3 && time <= duration + 0.3);
      const elapsed = Math.min(duration, Math.max(0, time));
      if (elapsed === lastTime) return;
      lastTime = elapsed;
      let position = 0;
      let completedItems = 0;
      stops.forEach(({ start, hold }, index) => {
        const progress = clamp((time - start) / hold);
        // Each project fills an equal share, even when animations need more scroll distance.
        completedItems += progress;
        const player = players.get(index);
        if (player?.isLoaded) {
          const target = Math.min(progress * (player.totalFrames - 1), featured[index].showcase.holdFrame ?? Infinity);
          if (player.currentFrame !== target) player.goToAndStop(target, true);
        }
        if (elapsed >= start) position = index;
      });
      row.style.transform = `translateX(${-100 * position}%)`;
      root.style.setProperty('--showcase-progress', String(completedItems / stops.length));
    }

    function layout() {
      lastTime = -1;
      // Measure the tallest panel before pinning so zoomed or short screens never clip links.
      root.toggleAttribute('data-pinned', !reduced.matches);
      const style = getComputedStyle(viewport);
      const available = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      pinned = !reduced.matches && row.parentElement!.offsetHeight <= available;
      root.toggleAttribute('data-pinned', pinned);
      root.style.height = pinned ? `${viewport.offsetHeight * (1 + duration)}px` : '';
      if (!pinned) {
        row.style.transform = '';
        root.removeAttribute('data-active');
        nearby.disconnect();
      } else if (!loading) {
        nearby.observe(root);
      }
      render();
    }

    function revealFocusedPanel(event: FocusEvent) {
      if (!pinned || !(event.target instanceof HTMLElement) || !event.target.matches(':focus-visible')) return;
      const index = panels.indexOf(event.target.closest('article')!);
      if (index < 0) return;
      const top = root.getBoundingClientRect().top;
      const time = -top / viewport.offsetHeight;
      const { start, hold } = stops[index];
      if (time < start || time >= start + hold) {
        window.scrollBy({ top: top + (start + hold / 2) * viewport.offsetHeight, behavior: 'instant' });
        render();
      }
    }

    const nearby = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || !pinned || loading) return;
      loading = true;
      nearby.disconnect();
      const module = await import('lottie-web/build/player/lottie_light').catch(() => null);
      if (disposed || !module) return;
      const lottie = module.default;
      panels.forEach((panel, index) => {
        const path = featured[index].showcase.animation;
        const container = panel.querySelector<HTMLElement>('[data-lottie]');
        if (!path || !container) return;
        const player = lottie.loadAnimation({ container, path, renderer: 'svg', autoplay: false, loop: false });
        players.set(index, player);
        player.addEventListener('DOMLoaded', () => {
          lastTime = -1;
          render();
          container.setAttribute('data-ready', '');
        });
      });
    }, { rootMargin: '600px' });
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(row);
    resize.observe(viewport);
    window.addEventListener('resize', layout);
    reduced.addEventListener('change', layout);
    window.addEventListener('scroll', render, { passive: true });
    row.addEventListener('focusin', revealFocusedPanel);
    return () => {
      disposed = true;
      nearby.disconnect();
      resize.disconnect();
      players.forEach((player) => player.destroy());
      window.removeEventListener('resize', layout);
      reduced.removeEventListener('change', layout);
      window.removeEventListener('scroll', render);
      row.removeEventListener('focusin', revealFocusedPanel);
    };
  }, []);
  if (!featured.length) return null;

  return (
    <section ref={section} id="showcase" aria-labelledby="showcase-title" className="border-b-2 border-[var(--color-border-brutalist)] text-[var(--color-ink)]">
      <div ref={frame} className="showcase-frame px-6 pt-20">
      <div className="max-w-[1200px] w-full mx-auto overflow-clip">
        <h2 id="showcase-title" className="font-grotesk font-bold text-2xl-custom md:text-3xl-custom leading-tight mb-2">
          {lang === 'de' ? 'Schaufenster' : 'Showcase'}
        </h2>
        <div className="showcase-progress h-0.5 mb-3 md:mb-8 bg-[var(--color-ink)]" />
        <div ref={track} className="showcase-track">
          {featured.map(({ id, showcase, title, titleDe, summary, summaryDe, role, roleDe, startYear, endYear, links, colors }) => (
            <article key={id} className="grid md:grid-cols-[2fr_3fr] items-center gap-3 md:gap-8 lg:gap-16">
              <div className="showcase-art relative md:order-last aspect-[3/2] grid place-items-center overflow-hidden border-2 border-[var(--color-border-brutalist)]" style={{ backgroundColor: showcase.background }}>
                <img
                  src={showcase.image}
                  alt={showcase.alt[lang]}
                  loading="lazy"
                  className={`max-w-[81%] max-h-[83%] absolute -rotate-3 rounded-sm border-2 border-[#20221c] shadow-[6px_6px_0_#20221c] ${showcase.mobileImage ? 'left-[6%]' : ''}`}
                />
                {showcase.mobileImage && (
                  <img
                    src={showcase.mobileImage}
                    alt=""
                    loading="lazy"
                    className="absolute right-[7%] bottom-[6%] h-[77%] w-auto rotate-6 rounded-[8%/4%] border-[3px] border-[#20221c] shadow-[4px_4px_0_#20221c]"
                  />
                )}
                {showcase.sticker && (
                  <div aria-hidden="true" className="absolute left-[3%] bottom-[5%] w-[25%] aspect-square -rotate-12 rounded-full bg-[#fff0a8] border-2 border-[#20221c] shadow-[3px_3px_0_#20221c]">
                    <div data-lottie="" className="absolute inset-0" />
                    <img src={showcase.sticker} alt="" loading="lazy" className="w-full" />
                  </div>
                )}
              </div>
              <div>
                <p className="font-mono text-xs-custom uppercase tracking-wide text-[var(--color-ink-muted)]">
                  {[endYear ?? `${startYear} – ${lang === 'de' ? 'heute' : 'now'}`, lang === 'de' ? roleDe ?? role : role].filter(Boolean).join(' · ')}
                </p>
                <h3 className="font-serif text-2xl-custom lg:text-3xl-custom leading-tight my-2 md:my-4">
                  {lang === 'de' ? titleDe ?? title : title}
                </h3>
                <p className="font-grotesk text-base-custom leading-snug md:leading-relaxed">
                  {lang === 'de' ? summaryDe ?? summary : summary}
                </p>
                <div className="project-card-links flex flex-wrap gap-x-4 gap-y-2 mt-2 md:mt-6" style={{ ['--project-card-selection-bg' as string]: colors.border }}>
                  {links?.map(({ label, url }) => (
                    <ExternalLink key={url} href={url} accent={colors.border}>{label}</ExternalLink>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      </div>
    </section>
  );
}

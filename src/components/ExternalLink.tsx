import ExternalLinkGlyph from './ExternalLinkGlyph';

type ExternalLinkProps = {
  href: string;
  children: string;
  accent?: string;
  cardIndex?: number;
};

export default function ExternalLink({
  href, children, accent = 'var(--color-page-accent)', cardIndex,
}: ExternalLinkProps) {
  const lime = accent === 'var(--color-accent-lime)';
  const cardClass = cardIndex === undefined ? '' : cardIndex === 0
    ? 'project-card-primary-link'
    : 'project-card-secondary-link';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
      className={`project-card-link font-grotesk text-xs-custom uppercase tracking-widest hover:underline focus-visible:underline ${cardClass} ${lime ? 'accent-highlight highlight-invert' : ''}`}
      style={{
        color: lime ? undefined : accent,
        padding: lime ? 0 : undefined,
        textUnderlineOffset: '3px',
        transitionDelay: cardIndex ? `${(cardIndex - 1) * 55}ms` : undefined,
      }}
    >
      {children}
      <ExternalLinkGlyph />
    </a>
  );
}

export const SUPPORTED_LANGS = ['en', 'de'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

export function extractLangFromPathname(pathname: string): Lang | null {
  const match = pathname.match(/^\/(en|de)(?:\/|$)/);
  return match ? (match[1] as Lang) : null;
}

export function stripLangPrefix(pathname: string): string {
  const stripped = pathname.replace(/^\/(en|de)(?=\/|$)/, '') || '/';
  return stripped.length > 1 && stripped.endsWith('/') ? stripped.slice(0, -1) : stripped;
}

export function withLangPrefix(path: string, langPrefix: Lang | null): string {
  if (!langPrefix) return path;

  const match = path.match(/^([^?#]*)(.*)$/);
  const pathname = match ? match[1] : path;
  const suffix = match ? match[2] : '';

  const normalizedPathname = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const canonicalPathname = stripLangPrefix(normalizedPathname);
  const localizedPathname = canonicalPathname === '/'
    ? `/${langPrefix}`
    : `/${langPrefix}${canonicalPathname}`;

  return `${localizedPathname}${suffix}`;
}

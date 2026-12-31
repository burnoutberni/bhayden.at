declare const __CONTENT_IMAGES__: Record<string, { src: string; width: number; height: number }>;

export function contentImage(src: string) {
  return __CONTENT_IMAGES__[src] ?? { src };
}

import { FEATURES, type GuideSlug } from '@/lib/docs';

const SLUGS = FEATURES.flatMap(({ guides }) => guides).map(({ slug }) => slug);

/** A feature's number in the Dex design, its place in the catalog, like 007. Undefined for guides about the bot itself. */
export function numberOf(slug: GuideSlug) {
  const index = SLUGS.indexOf(slug);
  return index === -1 ? undefined : String(index + 1).padStart(3, '0');
}

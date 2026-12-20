import { fetchText } from 'utility/socialAlerts/fetch';

/**
 * Apple's public search and lookup of its music and podcast catalog, which needs no keys. Artists and podcasts are found by name or by
 * their Apple links, and an artist's releases are linked to album.link, which has them on every music app, Spotify too.
 */

const ITUNES = 'https://itunes.apple.com';
/** The size of a release's cover in posts, which Apple makes from the same link. */
const COVER_SIZE = '1000x1000bb';

interface ItunesArtist {
  wrapperType: 'artist';
  artistId: number;
  artistName: string;
}

interface ItunesRelease {
  wrapperType: 'collection';
  collectionId: number;
  collectionName: string;
  artistName: string;
  artworkUrl100?: string;
  releaseDate: string;
}

interface ItunesPodcast {
  collectionId: number;
  collectionName: string;
  feedUrl?: string;
}

async function itunes<T>(path: 'search' | 'lookup', query: Record<string, string>): Promise<T[]> {
  return (JSON.parse(await fetchText(`${ITUNES}/${path}?${new URLSearchParams(query).toString()}`)) as { results: T[] }).results;
}

/** The number in an Apple link, like music.apple.com/us/artist/name/159260351 or podcasts.apple.com/us/podcast/name/id1434243584. */
export const appleId = (input: string, host: string, kind: string) =>
  new RegExp(`^(?:https?://)?${host}/(?:\\w{2}/)?${kind}/(?:[^/]+/)?(?:id)?(\\d+)`).exec(input)?.[1];

/** An artist from what was typed: a link to them on Apple Music, or their name, which is searched for. */
export async function musicArtist(input: string): Promise<ItunesArtist | null> {
  const id = appleId(input, 'music\\.apple\\.com', 'artist');
  const results = id
    ? await itunes<ItunesArtist>('lookup', { id })
    : await itunes<ItunesArtist>('search', { term: input, media: 'music', entity: 'musicArtist', limit: '1' });
  return results.find((result) => result.wrapperType === 'artist') ?? null;
}

/** An artist's albums, EPs and singles that are out, newest first. Ones that only come out later are left out until they do. */
export async function artistReleases(artistId: string, count: number): Promise<ItunesRelease[]> {
  const results = await itunes<ItunesArtist | ItunesRelease>('lookup', { id: artistId, entity: 'album', sort: 'recent', limit: String(count) });
  const now = Date.now();
  return results
    .filter((result): result is ItunesRelease => result.wrapperType === 'collection' && Date.parse(result.releaseDate) <= now)
    .toSorted((a, b) => Date.parse(b.releaseDate) - Date.parse(a.releaseDate));
}

/** A release's cover, bigger than the one Apple lists. */
export const releaseCover = (release: Pick<ItunesRelease, 'artworkUrl100'>) => release.artworkUrl100?.replace(/\/\d+x\d+bb\./, `/${COVER_SIZE}.`) ?? null;

/** A page with a release on every music app. */
export const releaseLink = (release: Pick<ItunesRelease, 'collectionId'>) => `https://album.link/i/${release.collectionId}`;

/** A podcast's feed and name from what was typed: a link to it on Apple Podcasts, or its name, which is searched for. */
export async function podcastFeed(input: string): Promise<{ feedUrl: string; name: string } | null> {
  const id = appleId(input, 'podcasts\\.apple\\.com', 'podcast');
  const results = id
    ? await itunes<ItunesPodcast>('lookup', { id, entity: 'podcast' })
    : await itunes<ItunesPodcast>('search', { term: input, media: 'podcast', entity: 'podcast', limit: '1' });
  const podcast = results.find((result) => result.feedUrl);
  return podcast?.feedUrl ? { feedUrl: podcast.feedUrl, name: podcast.collectionName } : null;
}

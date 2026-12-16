/** The kinds of pictures Discord shows, by the bytes their files start with. WebP has its size in between. */
const KINDS: { contentType: string; extension: string; marks: { at: number; bytes: number[] }[] }[] = [
  { contentType: 'image/png', extension: '.png', marks: [{ at: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }] },
  { contentType: 'image/jpeg', extension: '.jpg', marks: [{ at: 0, bytes: [0xff, 0xd8, 0xff] }] },
  { contentType: 'image/gif', extension: '.gif', marks: [{ at: 0, bytes: [0x47, 0x49, 0x46, 0x38] }] },
  {
    contentType: 'image/webp',
    extension: '.webp',
    marks: [
      { at: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
      { at: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
    ],
  },
];

/** What kind of picture a file is, or null if it's none Discord shows. */
export const pictureType = (data: Uint8Array) =>
  KINDS.find(({ marks }) => marks.every(({ at, bytes }) => bytes.every((byte, index) => data[at + index] === byte))) ?? null;

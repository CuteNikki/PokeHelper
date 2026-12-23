import { describe, expect, test } from 'bun:test';

import { dataFile } from 'utility/dataFile';

describe('dataFile', () => {
  const data = { list: Array.from({ length: 200 }, () => 'the same again') };
  const contentOf = (made: ReturnType<typeof dataFile>) => made!.file.attachment as Buffer;

  test('is readable while it fits', () => {
    const made = dataFile(data, 'data.json');
    expect(made).toMatchObject({ name: 'data.json', isCompressed: false });
    expect(JSON.parse(contentOf(made).toString())).toEqual(data);
  });

  test('is compressed when it is too big, with all of it inside', () => {
    const made = dataFile(data, 'data.json', 1000);
    expect(made).toMatchObject({ name: 'data.json.gz', isCompressed: true });
    expect(contentOf(made).length).toBeLessThanOrEqual(1000);
    expect(JSON.parse(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(contentOf(made)))))).toEqual(data);
  });

  test('is nothing when even that does not fit', () => {
    expect(dataFile(data, 'data.json', 10)).toBeNull();
  });
});

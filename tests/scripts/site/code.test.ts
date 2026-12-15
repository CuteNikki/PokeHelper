import { expect, test } from 'bun:test';

import { sharedCode } from '../../../src/scripts/site/code';

test.each(sharedCode().map(({ file, content }) => [file.split('/dashboard/')[1], file, content]))(
  'the copy in %s matches the bot, or `bun run site-code` has to be run',
  async (_, file, content) => {
    expect(await Bun.file(file).text()).toBe(content);
  },
);

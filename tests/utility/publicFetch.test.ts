import { describe, expect, test } from 'bun:test';

import { downloadPublic, isPublicAddress } from 'utility/publicFetch';

/** Why a download failed, or null when it didn't. */
const failure = async (link: string) =>
  downloadPublic(link, { maxBytes: 1024, timeout: 2000 }).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );

describe('isPublicAddress', () => {
  test('refuse addresses that only the server can reach', () => {
    const local = [
      '127.0.0.1',
      '10.1.2.3',
      '192.168.0.1',
      '172.20.0.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '::',
      'fd00::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      // How URL writes the one above, and others carrying an IPv4 address
      '::ffff:7f00:1',
      '::ffff:a00:1',
      '64:ff9b::7f00:1',
      '2002:7f00:1::',
      '2001::1',
    ];
    for (const address of local) expect(isPublicAddress(address)).toBe(false);
  });

  test('take public ones', () => {
    for (const address of ['1.1.1.1', '8.8.8.8', '162.159.128.233', '2606:4700::1111']) expect(isPublicAddress(address)).toBe(true);
  });
});

describe('downloadPublic', () => {
  test('refuse a local address written in the link, however it is written', async () => {
    for (const link of ['http://127.0.0.1:1/', 'http://[::ffff:127.0.0.1]:1/', 'http://[::1]:1/', 'http://2130706433:1/'])
      expect(await failure(link)).toBe('Address is not allowed');
  });

  test('refuse a name that leads to a local address when connecting', async () => {
    expect(await failure('http://localhost:1/')).toBe('Address is not allowed');
  });

  test('refuse other kinds of links', async () => {
    expect(await failure('file:///etc/passwd')).toBe('Not a web address: file:');
  });
});

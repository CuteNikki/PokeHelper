/**
 * Logging in to the dashboard while the video guides are recorded, without Discord: loaded into the dashboard's server with
 * `node --import`, which strips its types, it answers its questions to Discord's API as the made-up server's owner, Alex, who manages it.
 * GUIDE_USER and GUIDE_SERVER are their IDs, GUIDE_USER_AVATAR Alex's picture's hash, GUIDE_SERVER_NAME and GUIDE_SERVER_ICON the server's name and icon hash.
 */
const realFetch = globalThis.fetch;
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

globalThis.fetch = Object.assign((input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith('https://discord.com/api/')) return realFetch(input, init);
  if (url.endsWith('/oauth2/token'))
    return Promise.resolve(json({ access_token: 'guide', token_type: 'Bearer', expires_in: 604800, scope: 'identify guilds' }));
  if (url.endsWith('/oauth2/token/revoke')) return Promise.resolve(json({}));
  if (url.endsWith('/users/@me'))
    return Promise.resolve(json({ id: process.env.GUIDE_USER, username: 'alex', global_name: 'Alex', avatar: process.env.GUIDE_USER_AVATAR ?? null }));
  if (url.endsWith('/users/@me/guilds')) {
    return Promise.resolve(
      json([
        { id: process.env.GUIDE_SERVER, name: process.env.GUIDE_SERVER_NAME, icon: process.env.GUIDE_SERVER_ICON, owner: true, permissions: '2147483647' },
      ]),
    );
  }
  return Promise.resolve(new Response('The guides only know who is logged in and their servers', { status: 404 }));
}, realFetch);

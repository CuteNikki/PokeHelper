# PokeHelper

A Discord bot (`src/`, discord.js on Bun, Prisma + PostgreSQL) and its website with a dashboard (`dashboard/`, Next.js + shadcn, a package of its own). The README lists what each feature does. Read `dashboard/AGENTS.md` before writing dashboard code.

## Checks

`.githooks/pre-commit` runs these on every commit, side by side on a copy of the staged files, and stops the commit if one fails. It takes about 15 seconds. It's on once `git config core.hooksPath .githooks` was run in the clone. Fix what it finds, never skip it with `--no-verify`. In the bot's folder:

- `bun run typecheck`
- `bun run lint`
- `bun test` (runs the dashboard's tests too)
- `bunx prettier --check src art tests '*.{json,md,mjs,ts,yml}'`

`bun run format` fails in the bot's folder, as it also reads `dashboard/`, whose Prettier plugin isn't installed there. Name the files or folders instead, like `bunx prettier --write src`.

In `dashboard/`, when it or `src/` changed: `bun run typecheck`, `bun run lint` and `bunx prettier --check .`. Run `bun run build` yourself when routes changed, as the hook doesn't.

## Layout

- `src/handlers/{commands,buttons,selects,events}/<feature>/`: one default export per file, made with a class from `src/classes/base`. Files are found by themselves, and buttons and selects by their custom ID or its prefix. Keep them thin.
- `src/utility/<feature>`: what the features do. `src/database/`: every query. `src/settings/`: the settings panels in Discord, made with `createSettingsPanel`.
- `src/api/`: the private API for the dashboard. Its types are in `src/api/types.ts`.
- `src/locales/{en,de}/`: the bot's texts. English is the source, German uses "du".
- `dashboard/src/i18n/messages/`: the website's texts. `dashboard/docs/{en,de}/`: the guides. `dashboard/texts/{en,de}/`: changelog and FAQ. Always both languages.
- `tests/` mirrors `src/`. The dashboard's tests are next to the code.

Imports go by the paths in `tsconfig.json`, like `utility/text`, not `../../`.

## Bot and dashboard

- What's checked, like permissions and limits, is checked in the bot, never only in the dashboard. Put rules that Discord's panels and the API share in `src/utility`.
- The dashboard can only `import type` from the bot (`bot/api`, `bot/cards`). Importing a value breaks its build, so send values in the API's answer.
- Settings pages are made from `Section` cards with `Setting` rows in `components/settings`, with short, plain hints. Take the leveling page as the example. A new page also needs its path in `lib/pages.ts` and its skeleton in `server-skeleton.tsx`.
- Picking a role, channel or message uses `components/search-select.tsx`. The plain `Select` is for short, fixed choices.

## Made files

Never change these by hand. Tests compare the first two with their source.

| After changing                                                     | Run in the bot's folder                            |
| ------------------------------------------------------------------ | -------------------------------------------------- |
| Command or setting names, descriptions, order, `catalog.ts`        | `bun run docs`                                     |
| `src/scripts/preview/markdown.ts`, `src/utility/messages/parts.ts` | `bun run site-code` (copies them to the dashboard) |
| Messages the website shows, the preview's `page.css`               | `bun run site-messages` (needs Docker)             |
| `prisma/schema.prisma`                                             | a new migration, then `bunx prisma generate`       |

## Adding a feature

1. Add it to `src/utility/catalog.ts`, which sets its place in `/help`, the docs, the Features menu and the dashboard.
2. Give it a switch to turn it off without losing its settings, and texts in both languages.
3. Write its guide and add its dashboard page to `dashboard/src/lib/pages.ts`.
4. If it stores something about members, add that to the download and deletion in `/privacy`, and to the privacy policy in `dashboard/legal/`.
5. Update the README, `listing/` and the changelog, and add a scene in `src/scripts/preview/scenes.ts`.

Jobs and startup work must be safe with several processes: ask `ownsGuild` or `ownsGlobalWork` from `utility/shards.ts` first. Fetch addresses that users typed in only through `utility/publicFetch.ts`.

## Messages in Discord

- Lines are `Label: **value**`. Mentions, channels, dates and inline code aren't bold.
- Sections are separated by dividers, not blank lines. Titles are short and have no mentions.
- One line per count, no long `·` chains. Details go in small text (`-#`) under the line.
- Commands in texts are `{{command.name sub}}`, which become clickable, never a typed `/name`.
- Lists to pick from have a button per item, in pages. A message holds at most 40 components.
- Back buttons have their own row at the bottom.

## Looking at changes

- Messages: `bun run preview [scene...] --before` draws them like Discord does, next to the last commit's, into `out/preview`. Needs Docker. `--stop` removes its database.
- Dashboard: `bun run dev` in both folders, the website is on port 3100. The bot doesn't reload by itself, so restart it after changing `src/`.
- `bun run guides` records the guides' videos, which takes long. Name the guides to record only those.

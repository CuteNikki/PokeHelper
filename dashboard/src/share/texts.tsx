import 'server-only';

import { getTranslations } from 'next-intl/server';

import type { Locale } from '@/i18n/locales';
import { BASICS, FEATURES, guideFor, guideOf, type GuideSlug } from '@/lib/docs';
import { highlightsOf, openingOf, partsOf, plain } from '@/lib/markdown-parts';
import { FEATURE_GROUPS } from '@/lib/pages';
import { type BotCommand, CATEGORIES, localizeCommand, referenceIn } from '@/lib/reference';
import { readText } from '@/lib/texts';
import { CARD, Chips, clamp, Column, frame, heading, Icon, type MascotPlace, MUTED, ONE_LINE, Row, TEXT } from '@/share/parts';
import { COLORS } from '@/share/scene';

/** The mascot on the right, and how much room that leaves for chips on the left. */
const BESIDE_CHIPS: MascotPlace = { width: 300, left: 840, top: 240 };
const CHIPS_WIDTH = 740;

/** An icon in a box of its own, before a title. */
function IconBox({ icon, size = 104 }: { icon: Parameters<typeof Icon>[0]['icon']; size?: number }) {
  return (
    <div style={{ ...CARD, width: size, height: size, borderRadius: size / 4, alignItems: 'center', justifyContent: 'center' }}>
      <Icon icon={icon} size={size * 0.54} />
    </div>
  );
}

export async function home(locale: Locale) {
  const [t, tGuides] = await Promise.all([getTranslations({ locale, namespace: 'home' }), getTranslations({ locale, namespace: 'guides' })]);
  // What it's called and the highlighted part, each on lines of its own
  const [title, highlight] = t.raw('title').split(/<\/?mark>/);
  const features = (['counting', 'guess', 'leveling', 'pokedex', 'tickets', 'role-menus', 'giveaways'] as const).map(guideOf);
  return frame({
    mascot: { width: 370, left: 800, top: 200 },
    children: (
      <Column style={{ flex: 1, justifyContent: 'flex-end' }}>
        <div style={heading(74)}>{title.trim()}</div>
        <div style={{ ...heading(74), color: COLORS.primary }}>{highlight}</div>
        <Chips chips={features.map(({ slug, icon }) => ({ label: tGuides(`${slug}.title`), icon }))} style={{ width: 720, marginTop: 34 }} />
      </Column>
    ),
  });
}

/** All guides, by name. */
export async function docs(locale: Locale) {
  const [t, tGuides] = await Promise.all([getTranslations({ locale, namespace: 'docs' }), getTranslations({ locale, namespace: 'guides' })]);
  return frame({
    title: t('title'),
    about: t('about'),
    children: (
      <Chips
        chips={[...FEATURES, BASICS].flatMap(({ guides }) => guides.map(({ slug, icon }) => ({ label: tGuides(`${slug}.title`), icon })))}
        style={{ marginTop: 34 }}
      />
    ),
  });
}

/** As many as fit. */
const MAX_LINES = 4;
/** With less, a guide's parts fill the rest. */
const FEW_COMMANDS = 3;

interface Line {
  name: string;
  about: string | null;
}

/** A guide's commands, which it lists in a block with a category and maybe some names. A single one is shown with what's in it instead. */
function commandsIn(text: string, locale: Locale): Line[] {
  const block = /^```commands\n(.+)\n```/m.exec(text)?.[1];
  if (!block) return [];
  const [category, names] = block.split(':');
  const wanted = names?.split(',').map((name) => name.trim());
  const isWanted = (command: BotCommand) => command.kind === 'slash' && command.category === category && (!wanted || wanted.includes(command.id));
  const commands = referenceIn(locale).commands.filter(isWanted);
  const lines = commands.map(({ name, description }) => ({ name: `/${name}`, about: description }));
  if (commands.length > 1) return lines;
  return [...lines, ...commands.flatMap(({ name, subcommands }) => subcommands.map((each) => ({ name: `/${name} ${each.name}`, about: each.description })))];
}

/** What a guide is about, with the commands it's about, or else its parts. */
export async function guide(locale: Locale, slug: GuideSlug) {
  const [t, tAll, text] = await Promise.all([getTranslations({ locale, namespace: 'guides' }), getTranslations({ locale }), readText('docs', slug, locale)]);
  const commands = commandsIn(text, locale);
  // The part with only the commands has nothing to open with
  const parts: Line[] = partsOf(text.replace(/`(\/[^`\n]+)`/g, (_, command: string) => localizeCommand(command, locale)))
    .map(({ title, body }) => ({ name: title, about: openingOf(body) }))
    .filter(({ about }) => about);
  const lines = (commands.length < FEW_COMMANDS ? [...commands, ...parts] : commands).slice(0, MAX_LINES);
  const { icon } = guideOf(slug);
  return frame({
    title: t(`${slug}.title`),
    about: t(`${slug}.about`),
    icon: <IconBox icon={icon} />,
    children:
      slug === 'commands' ? (
        <Chips chips={Object.values(CATEGORIES).map((key) => ({ label: tAll(key) }))} size={TEXT.body} style={{ marginTop: 40 }} />
      ) : (
        <Lines lines={lines} />
      ),
  });
}

/** Things with a line about each, in a card. */
function Lines({ lines }: { lines: Line[] }) {
  return (
    <Column style={{ ...CARD, flexDirection: 'column', marginTop: 28, padding: '10px 36px' }}>
      {lines.map(({ name, about }, index) => (
        <Column key={name} style={{ padding: '9px 0', ...(index > 0 && { borderTop: `2px solid ${COLORS.border}` }) }}>
          <div style={{ ...heading(TEXT.body, 800), color: COLORS.primary }}>{name}</div>
          {about && <div style={{ ...MUTED, ...ONE_LINE, fontSize: TEXT.small }}>{about}</div>}
        </Column>
      ))}
    </Column>
  );
}

const MAX_QUESTIONS = 4;

/** The first questions, with how their answers start. */
export async function faq(locale: Locale) {
  const [t, text] = await Promise.all([getTranslations({ locale, namespace: 'pages.faq' }), readText('texts', 'faq', locale)]);
  return frame({
    title: t('title'),
    children: (
      <Row style={{ flexWrap: 'wrap', gap: 24, marginTop: 36 }}>
        {partsOf(text)
          .slice(0, MAX_QUESTIONS)
          .map(({ title, body }) => (
            <Column key={title} style={{ ...CARD, flexDirection: 'column', width: 524, height: 200, padding: '22px 28px' }}>
              <div style={{ ...heading(TEXT.small, 800), ...ONE_LINE }}>{title}</div>
              <div style={{ ...MUTED, ...clamp(3), fontSize: TEXT.small, marginTop: 8 }}>{openingOf(body)}</div>
            </Column>
          ))}
      </Row>
    ),
  });
}

const MAX_NEWS = 6;

/** What's new in the newest part. */
export async function changelog(locale: Locale) {
  const [t, tShare, text] = await Promise.all([
    getTranslations({ locale, namespace: 'pages.changelog' }),
    getTranslations({ locale, namespace: 'share' }),
    readText('texts', 'changelog', locale),
  ]);
  const [{ title, body }] = partsOf(text);
  const news = highlightsOf(body);
  const more = news.length - MAX_NEWS;
  return frame({
    title: t('title'),
    about: title,
    children: (
      <Column style={{ ...CARD, flexDirection: 'column', marginTop: 32, padding: '22px 36px' }}>
        {news.slice(0, MAX_NEWS).map((each) => (
          <Row key={each} style={{ alignItems: 'center', padding: '5px 0' }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, marginRight: 20, backgroundColor: COLORS.primary }} />
            <div style={{ ...heading(TEXT.body, 800), ...ONE_LINE, flex: 1 }}>{each}</div>
          </Row>
        ))}
        {more > 0 && <div style={{ ...MUTED, fontSize: TEXT.small, marginTop: 6, marginLeft: 34 }}>{tShare('more', { count: more })}</div>}
      </Column>
    ),
  });
}

/** What a legal text covers, and when it was last changed if it says so. */
export async function legal(locale: Locale, name: 'imprint' | 'privacy' | 'terms') {
  const [t, text] = await Promise.all([getTranslations({ locale, namespace: 'legal' }), readText('legal', name, locale)]);
  const updated = /^_(.+)_$/m.exec(text)?.[1];
  const parts = partsOf(text);
  const hasRoom = parts.length < 5;
  return frame({
    title: t(`${name}.title`),
    about: t(`${name}.about`),
    // Where there's room for it
    ...(hasRoom && { mascot: BESIDE_CHIPS }),
    children: (
      <Column style={{ flex: 1, marginTop: 40 }}>
        <Chips chips={parts.map(({ title }) => ({ label: plain(title) }))} {...(hasRoom && { size: TEXT.body, style: { width: CHIPS_WIDTH } })} />
        {updated && <div style={{ ...MUTED, marginTop: 28 }}>{updated}</div>}
      </Column>
    ),
  });
}

/** A feature's first settings, from the block its guide lists them in. */
function settingsIn(text: string, locale: Locale): Line[] {
  const block = /^```settings[^\n]*\n(.+)\n```/m.exec(text)?.[1] ?? '';
  return (referenceIn(locale).settings[block] ?? []).map(({ label, description }) => ({ name: label, about: description }));
}

/**
 * The login, which is all that a shared link to the dashboard shows, as who's asked for the picture isn't logged in. With the settings of
 * the feature it leads to, if it's the page of one, but never anything about the server.
 */
export async function login(locale: Locale, page: string | null) {
  const [t, tGuides] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getTranslations({ locale, namespace: 'guides' })]);
  const features = FEATURE_GROUPS.flatMap(({ pages }) => pages);
  const feature = features.find(({ path }) => path === page);
  if (!feature) {
    const { icon } = guideOf('dashboard');
    const guides = [...new Set(features.map((each) => guideFor(each.feature)))];
    return frame({
      title: t('dashboard'),
      about: tGuides('dashboard.about'),
      icon: <IconBox icon={icon} />,
      mascot: BESIDE_CHIPS,
      children: (
        <Chips chips={guides.map((each) => ({ label: tGuides(`${each.slug}.title`), icon: each.icon }))} style={{ width: CHIPS_WIDTH, marginTop: 40 }} />
      ),
    });
  }
  const { slug, icon } = guideFor(feature.feature);
  const settings = settingsIn(await readText('docs', slug, locale), locale).slice(0, MAX_LINES);
  return frame({
    title: tGuides(`${slug}.title`),
    about: `${t('dashboard')} · ${tGuides(`${slug}.about`)}`,
    icon: <IconBox icon={icon} />,
    children: settings.length > 0 && <Lines lines={settings} />,
  });
}

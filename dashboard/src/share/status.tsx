import 'server-only';

import { getFormatter, getTranslations } from 'next-intl/server';

import type { Locale } from '@/i18n/locales';
import { fetchStatus, fetchStatusHistory } from '@/lib/bot';
import { PICTURE_SIZE } from '@/lib/metadata';
import { statusFormat } from '@/lib/status-format';
import { type DayLevel, levelOf, uptimeOf } from '@/lib/status-history';
import { BOTTOM, CARD, Column, frame, heading, INNER_WIDTH, MUTED, Row, TEXT } from '@/share/parts';
import { COLORS } from '@/share/scene';

const GREEN = '#248046';
/** The bars' colors, like on the page. */
const LEVELS: Record<DayLevel, string> = { up: GREEN, short: '#e17100', long: '#da373c', none: '#d9dbe3' };

const PADDING = 36;
const GAP = 4;
/** Of the card around the bars. */
const BORDER = 2;
/** How high the card is, with the uptime or with only a sentence, so the mascot can stand behind it. */
const CARD_HEIGHT = { uptime: 260, sentence: 168 };
/** How much of the mascot's picture is above the card: down to its cheeks. */
const PEEKING = 217;

/** How the bot is doing now, with the uptime of each of the last days. */
export async function status(locale: Locale) {
  const [t, format, now, history] = await Promise.all([
    getTranslations({ locale, namespace: 'pages.status' }),
    getFormatter({ locale }),
    fetchStatus().catch(() => null),
    fetchStatusHistory(),
  ]);
  const tShare = await getTranslations({ locale, namespace: 'share' });
  const { percent } = statusFormat(format);
  const days = history?.days ?? [];
  const uptime = (stretches: typeof days) => {
    const share = uptimeOf(stretches);
    return share === null ? t('history.noData') : percent(share);
  };
  const facts = [
    { label: t('ping'), value: !now ? '-' : now.ping === null ? t('pingUnknown') : t('pingValue', { ms: now.ping }) },
    { label: `${t('history.uptime')} · ${format.number(24, { style: 'unit', unit: 'hour' })}`, value: uptime(history?.recent ?? []) },
    { label: `${t('history.uptime')} · ${format.number(days.length, { style: 'unit', unit: 'day', unitDisplay: 'long' })}`, value: uptime(days) },
  ];
  // Nothing is known when the site started while the bot was offline
  const isKnown = now !== null || days.length > 0;
  const cardHeight = isKnown ? CARD_HEIGHT.uptime : CARD_HEIGHT.sentence;
  const bar = (INNER_WIDTH - 2 * PADDING - 2 * BORDER - GAP * (days.length - 1)) / Math.max(days.length, 1);

  return frame({
    // It's a moment, and a link stays in a chat for long
    note: tShare('asOf', {
      time: format.dateTime(new Date(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' }),
    }),
    mascot: { width: 250, left: 540, top: PICTURE_SIZE.height - BOTTOM - cardHeight - PEEKING },
    title: t('title'),
    children: (
      <Column style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Row style={{ alignItems: 'center' }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, marginRight: 26, backgroundColor: now ? GREEN : COLORS.destructive }} />
          <div style={heading(TEXT.huge)}>{now ? t('online') : t('offline')}</div>
        </Row>
        <Column style={{ ...CARD, flexDirection: 'column', marginTop: 20, height: cardHeight, padding: PADDING }}>
          {isKnown ? (
            <Row style={{ justifyContent: 'space-between' }}>
              {facts.map(({ label, value }) => (
                <Column key={label}>
                  <div style={{ ...MUTED, fontSize: TEXT.small }}>{label}</div>
                  <div style={heading(TEXT.value)}>{value}</div>
                </Column>
              ))}
            </Row>
          ) : (
            <div style={{ fontSize: TEXT.lead }}>{t('offlineText')}</div>
          )}
          {days.length > 0 && (
            <Row style={{ gap: GAP, marginTop: 26 }}>
              {days.map((day) => (
                <div key={day.start} style={{ width: bar, height: 64, borderRadius: 3, backgroundColor: LEVELS[levelOf(day)] }} />
              ))}
            </Row>
          )}
        </Column>
      </Column>
    ),
  });
}

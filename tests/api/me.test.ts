import { describe, expect, test } from 'bun:test';

import { asBirthday, asFriendCodes, asReminder } from 'api/me';

import { MAX_REMINDER_TEXT } from 'database/reminders';
import { parseFriendCode } from 'utility/friendCodes';
import { parsePickedTime } from 'utility/reminders/time';

const NOW = new Date('2026-12-17T12:00:00Z');
const SERVER = '10000000000000001';

describe('parsePickedTime', () => {
  test('reads the time on the clock in their timezone', () => {
    expect(parsePickedTime('2026-12-18', '09:00', NOW, 'Europe/Berlin')).toEqual(new Date('2026-12-18T08:00:00Z'));
    expect(parsePickedTime('2027-07-01', '09:00', NOW, 'Europe/Berlin')).toEqual(new Date('2027-07-01T07:00:00Z'));
    expect(parsePickedTime('2026-12-18', '09:00', NOW, 'UTC')).toEqual(new Date('2026-12-18T09:00:00Z'));
  });

  test("turns down days and times that don't exist, ones that passed and ones too far ahead", () => {
    for (const [date, time] of [
      ['2027-02-29', '09:00'],
      ['2026-13-01', '09:00'],
      ['2026-12-18', '24:00'],
      ['2026-12-18', '9:00'],
      ['18.12.2026', '09:00'],
    ] as const) {
      expect(parsePickedTime(date, time, NOW, 'UTC')).toBe('invalid');
    }
    expect(parsePickedTime('2026-12-17', '11:00', NOW, 'UTC')).toBe('past');
    expect(parsePickedTime('2099-01-01', '09:00', NOW, 'UTC')).toBe('tooFar');
  });
});

describe('asReminder', () => {
  const reminder = { text: ' Feed the cat ', date: '2026-12-18', time: '09:00', repeat: null, delivery: 'dm' as const };

  test('takes what the page sends, without spaces around the text', () => {
    expect(asReminder(reminder, 'Europe/Berlin', NOW)).toEqual({
      ...reminder,
      text: 'Feed the cat',
      dueAt: new Date('2026-12-18T08:00:00Z'),
    });
    expect(asReminder({ ...reminder, repeat: 'weekly' }, 'UTC', NOW).repeat).toBe('weekly');
  });

  test('turns down an empty or too long text, unknown repeats and deliveries, and times that passed', () => {
    for (const changed of [
      { text: '   ' },
      { text: 'a'.repeat(MAX_REMINDER_TEXT + 1) },
      { repeat: 'hourly' },
      { delivery: 'email' },
      { date: '2026-12-32' },
      { date: '2026-12-17', time: '11:00' },
    ]) {
      expect(() => asReminder({ ...reminder, ...changed }, 'UTC', NOW)).toThrow();
    }
  });
});

describe('asBirthday', () => {
  const birthday = { date: '2000-05-01', timezone: null, showAge: true, everywhere: false, serverIds: [SERVER] };

  test('takes what the page sends', () => {
    expect(asBirthday(birthday, NOW)).toEqual({ ...birthday, date: new Date('2000-05-01T00:00:00Z') });
    expect(asBirthday({ ...birthday, timezone: 'Europe/Berlin' }, NOW).timezone).toBe('Europe/Berlin');
  });

  test("turns down dates that don't exist or are still ahead, unknown timezones and bad server lists", () => {
    for (const changed of [
      { date: '2001-02-29' },
      { date: '2027-01-01' },
      { timezone: 'Mars/Olympus' },
      { serverIds: [SERVER, SERVER] },
      { serverIds: ['not a server'] },
      { showAge: 'yes' },
    ]) {
      expect(() => asBirthday({ ...birthday, ...changed }, NOW)).toThrow();
    }
  });
});

describe('asFriendCodes', () => {
  test('keeps codes as the game writes them, and empty ones as none', () => {
    const codes = asFriendCodes({ nintendoSwitch: '', pokemonGo: '1234 5678 9012', pokemonSleep: null, tcgPocket: '   ' });
    expect(codes).toEqual({ nintendoSwitch: null, pokemonGo: parseFriendCode('pokemonGo', '123456789012'), pokemonSleep: null, tcgPocket: null });
  });

  test('turns down codes with the wrong number of digits', () => {
    expect(() => asFriendCodes({ pokemonGo: '1234' })).toThrow();
  });
});

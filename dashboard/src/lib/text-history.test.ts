/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';

import { type Snapshot, TextHistory } from './text-history';

const at = (text: string): Snapshot => ({ text, from: text.length, to: text.length });

describe('TextHistory', () => {
  test('undoes and redoes changes made at once one by one', () => {
    const history = new TextHistory();
    history.record(at(''), 'edit', 0);
    history.record(at('a'), 'edit', 1);
    expect(history.undo(at('ab'))?.text).toBe('a');
    expect(history.undo(at('a'))?.text).toBe('');
    expect(history.undo(at(''))).toBeNull();
    expect(history.redo(at(''))?.text).toBe('a');
    expect(history.redo(at('a'))?.text).toBe('ab');
    expect(history.redo(at('ab'))).toBeNull();
  });

  test('undoes typing a word at a time', () => {
    const history = new TextHistory();
    history.record(at(''), 'typing', 0);
    history.record(at('h'), 'typing', 100);
    history.record(at('hi'), 'typing', 200, true);
    history.record(at('hi '), 'typing', 300);
    expect(history.undo(at('hi t'))?.text).toBe('hi ');
    expect(history.undo(at('hi '))?.text).toBe('');
  });

  test('starts a new step after a pause', () => {
    const history = new TextHistory();
    history.record(at(''), 'typing', 0);
    history.record(at('a'), 'typing', 5000);
    expect(history.undo(at('ab'))?.text).toBe('a');
  });

  test('keeps a change made at once apart from the typing around it', () => {
    const history = new TextHistory();
    history.record(at(''), 'typing', 0);
    history.record(at('a'), 'edit', 100);
    history.record(at('**a**'), 'typing', 200);
    expect(history.undo(at('**a**b'))?.text).toBe('**a**');
    expect(history.undo(at('**a**'))?.text).toBe('a');
  });

  test('forgets what could be redone after a new change', () => {
    const history = new TextHistory();
    history.record(at(''), 'edit', 0);
    history.undo(at('a'));
    history.record(at(''), 'edit', 1);
    expect(history.redo(at('b'))).toBeNull();
  });
});

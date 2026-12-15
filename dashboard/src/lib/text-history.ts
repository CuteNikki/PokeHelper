/** A text with what's selected in it, which undo and redo go back to. */
export interface Snapshot {
  text: string;
  from: number;
  to: number;
}

/** How a change was made: typed, which is undone a word or a pause at a time like in editors, or made at once, which is undone alone. */
export type ChangeKind = 'typing' | 'edit';

/** Typing with pauses shorter than this is undone together. */
const TYPING_PAUSE = 1000;
/** As many steps back as anyone undoes, so a long session doesn't keep every keystroke. */
const MAX_STEPS = 200;

/**
 * Undo and redo for a text field. Browsers forget their own as soon as a page sets the text itself, like when a suggestion or a
 * format is picked, so the field keeps its own for everything.
 */
export class TextHistory {
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];
  private typingSince: number | null = null;

  /**
   * Keeps how the text was before a change. Typing goes together with the typing before it, until a pause or the end of a word, so it
   * comes with the time it was typed at.
   */
  record(before: Snapshot, kind: ChangeKind, now = 0, endsWord = false) {
    const goesOn = kind === 'typing' && this.typingSince !== null && now - this.typingSince < TYPING_PAUSE;
    if (!goesOn) {
      this.past.push(before);
      if (this.past.length > MAX_STEPS) this.past.shift();
    }
    this.future = [];
    this.typingSince = kind === 'typing' && !endsWord ? now : null;
  }

  /** How the text was before the last change, or null with nothing to undo. */
  undo(current: Snapshot): Snapshot | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(current);
    this.typingSince = null;
    return previous;
  }

  /** The change that was undone last, or null with nothing to redo. */
  redo(current: Snapshot): Snapshot | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(current);
    this.typingSince = null;
    return next;
  }

  /** Forgets everything, for a text that was changed somewhere else, which the steps wouldn't fit anymore. */
  clear() {
    this.past = [];
    this.future = [];
    this.typingSince = null;
  }
}

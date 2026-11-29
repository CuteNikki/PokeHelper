import { expect, test } from 'bun:test';

import { actionBackId, parseActionBackId, parseReactionPickId, REACTION_PICK_PREFIX, withComponentDisabled } from 'utility/actions/message';

test('the back button carries the action, who did it and to whom', () => {
  const id = actionBackId('hug', '111', '222');
  expect(id.length).toBeLessThanOrEqual(100);
  expect(parseActionBackId(id)).toEqual({ action: 'hug', userId: '111', targetId: '222' });
});

test("a back button of an action that's gone, or no back button at all, is null", () => {
  expect(parseActionBackId('action-back:wave:111:222')).toBeNull();
  expect(parseActionBackId('action-back:hug:111')).toBeNull();
  expect(parseActionBackId('settings:hug:111:222')).toBeNull();
});

test('turns off only the component of the custom ID, however deep it is', () => {
  const components = [
    {
      type: 17,
      components: [
        { type: 10, content: 'text' },
        {
          type: 1,
          components: [
            { type: 2, custom_id: 'a' },
            { type: 2, custom_id: 'b' },
          ],
        },
      ],
    },
  ];
  expect(withComponentDisabled<unknown>(components, 'b')).toEqual([
    {
      type: 17,
      components: [
        { type: 10, content: 'text' },
        {
          type: 1,
          components: [
            { type: 2, custom_id: 'a' },
            { type: 2, custom_id: 'b', disabled: true },
          ],
        },
      ],
    },
  ]);
  // The original stays as it was
  expect(components[0]!.components[1]!.components![1]).toEqual({ type: 2, custom_id: 'b' });
});

test('the reaction select carries the message and its author', () => {
  expect(parseReactionPickId(`${REACTION_PICK_PREFIX}333:444`)).toEqual({ messageId: '333', authorId: '444' });
  expect(parseReactionPickId(`${REACTION_PICK_PREFIX}333`)).toBeNull();
  expect(parseReactionPickId('action-pick:333:444')).toBeNull();
});

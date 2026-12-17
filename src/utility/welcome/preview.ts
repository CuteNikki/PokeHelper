import {
  channelMention,
  type ChatInputCommandInteraction,
  ContainerBuilder,
  inlineCode,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
  type ButtonInteraction,
} from 'discord.js';

import { getOrCreateWelcomeMessages, type WelcomeKind } from 'database/welcome';

import { WELCOME_CUSTOM_ID } from 'settings/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { formatPermissions } from 'utility/discord';
import { createResponse, quietMessageOf, sendError, sendResponse } from 'utility/response';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { buildWelcomeMessage, placeholderValues, isWelcomeKind, postWelcomeMessage, welcomeChannelProblem } from 'utility/welcome/message';
import {
  ALL_PLACEHOLDERS,
  DATE_STYLES,
  type DateStyle,
  fillPlaceholders,
  PLACEHOLDER_NAMES,
  type PlaceholderName,
  type PlaceholderValues,
} from 'utility/welcome/placeholders';

/** Preview: the message as it would be posted, with the one who pressed it as the member, only for them and without pinging anyone. */
export async function handleWelcomePreview(interaction: ButtonInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const kind = interaction.customId.slice(WELCOME_CUSTOM_ID.preview.length);
  if (!interaction.inCachedGuild() || !isWelcomeKind(kind)) return sendError(interaction, t('system.outdated'));

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const messages = await getOrCreateWelcomeMessages(interaction.guildId);
  const built = await buildWelcomeMessage(interaction.member, kind, messages[kind].content, guildTranslate(interaction.guild));

  const warnings = [
    built.unknown.length > 0 ? t('welcome.preview.unknown', { list: built.unknown.map((placeholder) => inlineCode(placeholder)).join(', ') }) : null,
    ...built.missingPictures.map((picture) => t('welcome.preview.badImage', { image: inlineCode(picture) })),
    ...built.brokenLinks.map((url) => t('welcome.preview.badLink', { url: inlineCode(url) })),
    ...built.cardProblems.map((problem) => t(`welcome.preview.card.${problem}`)),
  ].filter((warning) => warning !== null);
  const notes = [...warnings, subtext(t('welcome.preview.note'))].join('\n');
  const notice = createResponse(notes, warnings.length > 0 ? 'warning' : 'info').components ?? [];

  const preview = { ...built.payload, allowedMentions: { parse: [] } };
  // The notes go with the preview, unless a text near the limit leaves no room for them
  if (built.textLength + notes.length <= DiscordLimits.messageTextLength) {
    return interaction.editReply({ ...preview, components: [...(preview.components ?? []), ...notice] });
  }
  await interaction.editReply(preview);
  return interaction.followUp({ components: notice, flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral] });
}

/** The key a placeholder's description has in the translations, with a dash for the dot, which would nest the key. */
type AboutKey<N extends string> = N extends `${infer Head}.${infer Tail}` ? `${Head}-${Tail}` : N;
const aboutKey = (name: PlaceholderName) => name.replace('.', '-') as AboutKey<PlaceholderName>;

/** How many of someone's roles the list shows as the example of {user.roles}. */
const EXAMPLE_ROLES = 3;

/** A line per placeholder, with what it says and what it says for whoever looks. */
function placeholderLines(names: PlaceholderName[], values: PlaceholderValues, t: Translate): string[] {
  // Only the first roles, as someone with many would push the list over what a message can have
  const shownRoles = { ...values, user: { ...values.user, roleIds: values.user.roleIds.slice(0, EXAMPLE_ROLES) } };
  const moreRoles = values.user.roleIds.length - EXAMPLE_ROLES;
  return names.map((name) => {
    const filled = fillPlaceholders(`{${name}}`, shownRoles, t).text || t('welcome.list.empty');
    const example = name === 'user.roles' && moreRoles > 0 ? t('roleMenu.list.moreRoles', { roles: filled, count: moreRoles }) : filled;
    return `${inlineCode(`{${name}}`)} · ${t(`welcome.list.about.${aboutKey(name)}`)} · ${example}`;
  });
}

/** Placeholders: every placeholder and date style, each with what it says for the one who pressed it, which only they see. */
export async function handleWelcomePlaceholders(interaction: ButtonInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  // With all of them, so the level is looked up too
  const values = await placeholderValues(interaction.member, ALL_PLACEHOLDERS);

  const userNames = PLACEHOLDER_NAMES.filter((name) => name === 'user' || name.startsWith('user.'));
  const serverNames = PLACEHOLDER_NAMES.filter((name) => name === 'server' || name.startsWith('server.') || name === 'memberCount');
  const otherNames = PLACEHOLDER_NAMES.filter((name) => !userNames.includes(name) && !serverNames.includes(name));

  const placeholders = [
    t('welcome.list.title'),
    t('welcome.list.intro'),
    '',
    t('welcome.list.user'),
    ...placeholderLines(userNames, values, t),
    '',
    t('welcome.list.server'),
    ...placeholderLines(serverNames, values, t),
    '',
    t('welcome.list.other'),
    ...placeholderLines(otherNames, values, t),
  ].join('\n');

  // Shown with when the server was made, which is the same for everyone and far enough back for every style to say something
  const styles = [
    t('welcome.list.styles'),
    ...(Object.keys(DATE_STYLES) as DateStyle[]).map(
      (style) => `${inlineCode(`:${style}`)} · ${t(`welcome.list.styleNames.${style}`)} · ${fillPlaceholders(`{server.createdAt:${style}}`, values, t).text}`,
    ),
    t('welcome.list.ordinal', { example: fillPlaceholders('{memberCount:ordinal}', values, t).text }),
  ].join('\n');

  // Links to pictures are long, so on a server with long names the list could go over what a message can have
  const room = DiscordLimits.messageTextLength - styles.length;
  const container = new ContainerBuilder()
    .setAccentColor(ThemeColors.info)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(shorten(placeholders, room)))
    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Large))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(styles));
  return interaction.editReply(quietMessageOf(container));
}

/** /welcome-config test: post a message in its channel with whoever used it as the member, pinging nobody, to see it as everyone will. */
export async function runWelcomeTest(interaction: ChatInputCommandInteraction<'cached'>, kind: WelcomeKind): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

  const settings = (await getOrCreateWelcomeMessages(interaction.guildId))[kind];
  const target = welcomeChannelProblem(interaction.guild, settings.channelId, settings.content);
  switch (target.problem) {
    case 'noChannel':
      return sendError(interaction, t(`welcome.test.noChannel.${kind}`));
    case 'missingChannel':
      return sendError(interaction, t('welcome.test.missingChannel'));
    case 'permissions':
      return sendError(
        interaction,
        t('settings.channel.botPermissionsRefused', { channel: channelMention(settings.channelId!), permissions: formatPermissions(target.missing, t) }),
      );
  }

  const message = await postWelcomeMessage(target.channel, interaction.member, kind, settings.content, { parse: [] });
  if (!message) return sendError(interaction, t('welcome.test.failed'));
  const lines = [t(`welcome.test.posted.${kind}`, { url: message.url }), ...(settings.enabled ? [] : [t(`welcome.test.off.${kind}`)])];
  return sendResponse(interaction, createResponse(lines.join('\n'), 'success'));
}

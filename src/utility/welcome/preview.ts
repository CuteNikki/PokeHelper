import {
  ContainerBuilder,
  inlineCode,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  subtext,
  TextDisplayBuilder,
  type ButtonInteraction,
} from 'discord.js';

import { getOrCreateGuildWelcome } from 'database/welcome';

import { WELCOME_CUSTOM_ID } from 'settings/welcome';

import { DiscordLimits } from 'utility/discordLimits';
import { getTranslate, guildTranslate, type Translate } from 'utility/i18next';
import { createResponse, quietMessageOf, sendError } from 'utility/response';
import { shorten } from 'utility/text';
import { ThemeColors } from 'utility/theme';
import { buildWelcomeMessage, placeholderValues, WELCOME_KINDS, type WelcomeKind, welcomeSettingsOf } from 'utility/welcome/message';
import { DATE_STYLES, type DateStyle, fillPlaceholders, PLACEHOLDER_NAMES, type PlaceholderName, type PlaceholderValues } from 'utility/welcome/placeholders';

const isKind = (value: string): value is WelcomeKind => (WELCOME_KINDS as string[]).includes(value);

/** Preview: the message as it would be posted, with the one who pressed it as the member, only for them and without pinging anyone. */
export async function handleWelcomePreview(interaction: ButtonInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  const kind = interaction.customId.slice(WELCOME_CUSTOM_ID.preview.length);
  if (!interaction.inCachedGuild() || !isKind(kind)) return sendError(interaction, t('system.outdated'));

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  const config = await getOrCreateGuildWelcome(interaction.guildId);
  const built = await buildWelcomeMessage(interaction.member, kind, welcomeSettingsOf(config, kind), guildTranslate(interaction.guild));

  const warnings = [
    built.unknown.length > 0 ? t('welcome.preview.unknown', { list: built.unknown.map((placeholder) => inlineCode(placeholder)).join(', ') }) : null,
    built.missingImage ? t('welcome.preview.badImage', { image: inlineCode(built.missingImage) }) : null,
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

/** A line per placeholder, with what it says and what it says for whoever looks. */
function placeholderLines(names: PlaceholderName[], values: PlaceholderValues, t: Translate): string[] {
  return names.map((name) => {
    const example = fillPlaceholders(`{${name}}`, values, t).text || t('welcome.list.empty');
    return `${inlineCode(`{${name}}`)} · ${t(`welcome.list.about.${aboutKey(name)}`)} · ${example}`;
  });
}

/** Placeholders: every placeholder and date style, each with what it says for the one who pressed it, which only they see. */
export async function handleWelcomePlaceholders(interaction: ButtonInteraction): Promise<unknown> {
  const t = getTranslate(interaction.locale);
  if (!interaction.inCachedGuild()) return sendError(interaction, t('system.outdated'));

  await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
  // With all of them, so the level is looked up too
  const values = await placeholderValues(
    interaction.member,
    PLACEHOLDER_NAMES.map((name) => `{${name}}`),
  );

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

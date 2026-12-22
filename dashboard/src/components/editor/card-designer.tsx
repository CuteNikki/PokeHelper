'use client';

import type { CardPresetAnswer } from 'bot/api';
import type { Card, CardLine, CardOptions, CardShadow } from 'bot/cards';
import { cn } from 'cn';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createContext, use, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Toggle } from '@/components/ui/toggle';
import { cardRatio, fontOf, nearestWeight, switchedOn, useDrawnCard } from '@/lib/cards';
import { MAX_LINK } from '@/lib/message';
import type { CardTools } from '@/lib/placeholders';

type Range = keyof CardOptions['ranges'];

/** What the designer offers, for its fields. */
const ToolsContext = createContext<CardTools | null>(null);
const useTools = () => use(ToolsContext)!;

/* eslint-disable @next/next/no-img-element -- The card is drawn by the bot as a PNG, which comes as a data link */

/** The most of the window's height a card takes up in the designer, so there's room for its settings under a square one too. */
const MAX_CARD_HEIGHT = '40dvh';

/** The card as the bot draws it, for whoever looks, which keeps its size while it's drawn, so nothing below it moves. */
export function DrawnCard({ card, tools, className }: { card: Card; tools: CardTools; className?: string }) {
  const t = useTranslations('cardDesigner');
  const { answer, isDrawing, error } = useDrawnCard(card, tools);
  const ratio = cardRatio(tools.options, card);
  return (
    <div
      className={cn('relative mx-auto overflow-hidden rounded-lg bg-muted', className)}
      style={{ aspectRatio: ratio, maxWidth: `calc(${MAX_CARD_HEIGHT} * ${ratio})` }}
    >
      {answer && <img src={answer.picture} alt='' className={cn('size-full transition-opacity', isDrawing && 'opacity-70')} />}
      {!answer && (
        <span className={cn('absolute inset-0 grid place-content-center text-muted-foreground', !error && 'animate-pulse')}>
          {t(error ? 'failed' : 'drawing')}
        </span>
      )}
      {answer && error && <span className='absolute inset-x-0 bottom-0 bg-background/80 px-2 py-1 text-xs text-destructive'>{t('failed')}</span>}
    </div>
  );
}

interface CardDesignerProps {
  card: Card;
  tools: CardTools;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (card: Card) => void;
}

/** Everything about a card's look, with the card drawn on top. Changes go into the message right away; Done only closes it. */
export function CardDesigner({ card, tools, open, onOpenChange, onChange }: CardDesignerProps) {
  const t = useTranslations('cardDesigner');
  const { answer } = useDrawnCard(open ? card : null, tools);
  const isAboutServer = tools.kind === 'custom';
  const set = <K extends keyof Card>(key: K, changes: Partial<Card[K]>) => onChange({ ...card, [key]: { ...(card[key] as object), ...changes } });

  return (
    <ToolsContext value={tools}>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className='flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-3xl'>
          <DialogHeader className='p-4 pb-3'>
            <DialogTitle>{t('title')}</DialogTitle>
          </DialogHeader>
          <div className='border-b px-4 pb-4'>
            <DrawnCard card={card} tools={tools} />
          </div>
          <div className='flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-4'>
            {/* Scrolls with the settings, as only the card is worth its place on short screens */}
            <div className='grid grid-cols-1 gap-2 pb-3'>
              <DialogDescription>{t(isAboutServer ? 'descriptionServer' : 'description')}</DialogDescription>
              {answer?.problems.map((problem) => (
                <p key={problem} role='status' className='text-sm text-muted-foreground'>
                  {t(`problems.${problem}`)}
                </p>
              ))}
            </div>
            <Presets presets={tools.presets} onPick={(preset) => onChange(structuredClone(preset.card))} />
            <Section title={t('sections.layout')} defaultOpen>
              <Fields>
                <ChoiceField
                  label={t('size.label')}
                  value={card.size}
                  options={Object.keys(tools.options.sizes) as Card['size'][]}
                  optionLabel={(value) => t(`size.${value}`)}
                  onChange={(size) => onChange({ ...card, size })}
                />
                <ChoiceField
                  label={t('layout.label')}
                  value={card.size === 'square' ? STACKED[card.layout] : card.layout}
                  // A square card has no room for text beside the avatar
                  options={card.size === 'square' ? tools.options.layouts.filter((layout) => STACKED[layout] === layout) : tools.options.layouts}
                  optionLabel={(value) => t(`layout.${value}`)}
                  onChange={(layout) => onChange({ ...card, layout })}
                />
              </Fields>
            </Section>
            <BackgroundSection card={card} set={(changes) => set('background', changes)} />
            <DecorSection card={card} set={(changes) => set('decor', changes)} />
            <PanelSection card={card} set={(changes) => set('panel', changes)} />
            <AvatarSection card={card} set={(changes) => set('avatar', changes)} />
            <Section title={t('sections.spacing')}>
              <Fields>
                <RangeField label={t('spacing.inset')} range='inset' value={card.spacing.inset} onChange={(inset) => set('spacing', { inset })} />
                <RangeField label={t('spacing.padding')} range='padding' value={card.spacing.padding} onChange={(padding) => set('spacing', { padding })} />
                <RangeField
                  label={t('spacing.avatarGap')}
                  range='avatarGap'
                  value={card.spacing.avatarGap}
                  onChange={(avatarGap) => set('spacing', { avatarGap })}
                />
                <RangeField label={t('spacing.lineGap')} range='lineGap' value={card.spacing.lineGap} onChange={(lineGap) => set('spacing', { lineGap })} />
              </Fields>
            </Section>
            <LinesSection lines={card.lines} onChange={(lines) => onChange({ ...card, lines })} />
            <ProgressSection card={card} set={(changes) => set('progress', changes)} />
            <BigNumberSection card={card} set={(changes) => set('bigNumber', changes)} />
            <ChipsSection card={card} set={(changes) => set('chips', changes)} />
            <CornerSection card={card} set={(changes) => set('corner', changes)} />
          </div>
          <DialogFooter className='m-0'>
            <Button onClick={() => onOpenChange(false)}>{t('done')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ToolsContext>
  );
}

/** Where the avatar is on a card that has it above or below the text, like the bot draws a square one. */
const STACKED: Record<Card['layout'], Card['layout']> = { row: 'stack', 'row-reverse': 'stack-reverse', stack: 'stack', 'stack-reverse': 'stack-reverse' };

function Presets({ presets, onPick }: { presets: CardPresetAnswer[]; onPick: (preset: CardPresetAnswer) => void }) {
  const t = useTranslations('cardDesigner');
  return (
    <section className='flex flex-col gap-2 pb-3'>
      <h3 className='font-medium'>{t('presets.title')}</h3>
      <p className='text-muted-foreground'>{t('presets.hint')}</p>
      <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
        {presets.map((preset) => (
          <Button key={preset.id} variant='outline' className='justify-start' onClick={() => onPick(preset)}>
            <span className='size-4 shrink-0 rounded-full' style={{ background: `linear-gradient(135deg, ${preset.swatch[0]}, ${preset.swatch[1]})` }} />
            <span className='truncate'>{t(`presets.names.${preset.id as 'frosted'}`)}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}

function Section({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <Collapsible defaultOpen={defaultOpen} className='group/section border-t'>
      <CollapsibleTrigger className='flex w-full items-center justify-between py-3 font-medium outline-none focus-visible:underline'>
        {title}
        <ChevronDown className='size-4 text-muted-foreground transition-transform group-data-[state=open]/section:rotate-180' />
      </CollapsibleTrigger>
      <CollapsibleContent className='pb-4'>{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** Fields side by side where there's room. */
const Fields = ({ children }: { children: React.ReactNode }) => <div className='grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2'>{children}</div>;

function Labeled({ label, id, value, children }: { label: string; id: string; value?: string; children: React.ReactNode }) {
  return (
    <div className='flex min-w-0 flex-col gap-2'>
      <div className='flex items-center justify-between gap-2'>
        <label htmlFor={id} className='truncate'>
          {label}
        </label>
        {value !== undefined && <span className='shrink-0 text-muted-foreground tabular-nums'>{value}</span>}
      </div>
      {children}
    </div>
  );
}

function RangeField({
  label,
  range,
  value,
  unit = '',
  onChange,
}: {
  label: string;
  range: Range;
  value: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [min, max] = useTools().options.ranges[range];
  return (
    <Labeled label={label} id={id} value={`${value}${unit}`}>
      <Slider
        id={id}
        aria-label={label}
        aria-valuetext={`${value}${unit}`}
        min={min}
        max={max}
        value={[value]}
        className='h-5'
        onValueChange={([next]) => next !== undefined && onChange(next)}
      />
    </Labeled>
  );
}

const HEX = /^#?([\da-f]{6})$/i;

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const t = useTranslations('cardDesigner');
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <Labeled label={label} id={id}>
      <Popover onOpenChange={() => setTyped(null)}>
        <PopoverTrigger asChild>
          <Button id={id} variant='outline' className='justify-start font-mono font-normal'>
            <span className='size-4 shrink-0 rounded-full ring-1 ring-foreground/15' style={{ backgroundColor: value }} />
            {value}
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label={label} align='start' className='flex w-56 flex-col gap-2'>
          <input
            type='color'
            aria-label={label}
            value={value}
            className='h-24 w-full cursor-pointer rounded-md'
            onChange={(event) => {
              // What was typed is replaced by the color picked here
              setTyped(null);
              onChange(event.target.value);
            }}
          />
          <Input
            aria-label={t('hex', { color: label })}
            value={typed ?? value}
            maxLength={7}
            spellCheck={false}
            className='font-mono'
            onChange={(event) => {
              setTyped(event.target.value);
              const hex = HEX.exec(event.target.value.trim())?.[1];
              if (hex) onChange(`#${hex.toLowerCase()}`);
            }}
          />
        </PopoverContent>
      </Popover>
    </Labeled>
  );
}

function ChoiceField<T extends string | number>({
  label,
  value,
  options,
  optionLabel,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  optionLabel: (value: T) => string;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <Labeled label={label} id={id}>
      <Select value={String(value)} onValueChange={(picked) => onChange(options.find((option) => String(option) === picked)!)}>
        <SelectTrigger id={id} className='w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={String(option)}>
              {optionLabel(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Labeled>
  );
}

function TextInputField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const { options } = useTools();
  return (
    <Labeled label={label} id={id}>
      <Input id={id} value={value} maxLength={options.maxLineLength} onChange={(event) => onChange(event.target.value)} />
    </Labeled>
  );
}

function LinkField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Labeled label={label} id={id}>
      <Input
        id={id}
        type='url'
        value={value}
        maxLength={MAX_LINK}
        placeholder='https://example.com/picture.png'
        onChange={(event) => onChange(event.target.value)}
      />
    </Labeled>
  );
}

/** A font and one of the weights it has. A weight the new font doesn't have becomes its closest one. */
function FontFields({ value, onChange }: { value: Pick<CardLine, 'font' | 'weight'>; onChange: (value: Pick<CardLine, 'font' | 'weight'>) => void }) {
  const t = useTranslations('cardDesigner.lines');
  const { options } = useTools();
  return (
    <>
      <ChoiceField
        label={t('font')}
        value={value.font}
        options={options.fonts.map((each) => each.id)}
        optionLabel={(font) => fontOf(options, font).name}
        onChange={(font) => onChange({ font, weight: nearestWeight(options, font, value.weight) })}
      />
      <ChoiceField
        label={t('weight')}
        value={value.weight}
        options={fontOf(options, value.font).weights}
        optionLabel={(weight) => t(`weights.${weight as 400}`)}
        onChange={(weight) => onChange({ font: value.font, weight })}
      />
    </>
  );
}

/** A switch, with the fields that only matter while it's on under it. */
function SwitchField({
  label,
  checked,
  onChange,
  children,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className='flex flex-col gap-4 sm:col-span-2'>
      <div className='flex min-h-6 items-center justify-between gap-2'>
        <label htmlFor={id}>{label}</label>
        <Switch id={id} checked={checked} onCheckedChange={onChange} />
      </div>
      {checked && children && <div className='border-l-2 pl-4'>{children}</div>}
    </div>
  );
}

function ShadowFields({ value, onChange }: { value: CardShadow; onChange: (value: CardShadow) => void }) {
  const t = useTranslations('cardDesigner.shadow');
  const set = (changes: Partial<CardShadow>) => onChange({ ...value, ...changes });
  return (
    <Fields>
      <ColorField label={t('color')} value={value.color} onChange={(color) => set({ color })} />
      <RangeField label={t('opacity')} range='shadowOpacity' unit='%' value={value.opacity} onChange={(opacity) => set({ opacity })} />
      <RangeField label={t('blur')} range='shadowBlur' value={value.blur} onChange={(blur) => set({ blur })} />
      <RangeField label={t('x')} range='shadowOffset' value={value.x} onChange={(x) => set({ x })} />
      <RangeField label={t('y')} range='shadowOffset' value={value.y} onChange={(y) => set({ y })} />
    </Fields>
  );
}

interface SectionProps<K extends 'background' | 'decor' | 'panel' | 'avatar' | 'progress' | 'bigNumber' | 'chips' | 'corner'> {
  card: Card;
  set: (changes: Partial<Card[K]>) => void;
}

function BackgroundSection({ card: { background }, set }: SectionProps<'background'>) {
  const t = useTranslations('cardDesigner');
  const { options } = useTools();
  const isImage = background.type === 'image';
  return (
    <Section title={t('sections.background')}>
      <Fields>
        <ChoiceField
          label={t('background.type')}
          value={background.type}
          options={options.backgrounds}
          optionLabel={(value) => t(`background.types.${value}`)}
          onChange={(type) => set({ type })}
        />
        {isImage && (
          <ChoiceField
            label={t('background.image')}
            value={background.image}
            options={options.images}
            optionLabel={(value) => t(`background.images.${value}`)}
            onChange={(image) => set({ image })}
          />
        )}
        {isImage && background.image === 'url' && <LinkField label={t('background.url')} value={background.url} onChange={(url) => set({ url })} />}
        {isImage && <RangeField label={t('background.blur')} range='backgroundBlur' value={background.blur} onChange={(blur) => set({ blur })} />}
        {isImage && <RangeField label={t('background.dim')} range='dim' unit='%' value={background.dim} onChange={(dim) => set({ dim })} />}
        {isImage && (
          <ChoiceField
            label={t('background.fallback')}
            value={background.fallback}
            options={options.fallbacks}
            optionLabel={(value) => t(`background.fallbacks.${value}`)}
            onChange={(fallback) => set({ fallback })}
          />
        )}
        <ColorField
          label={t(background.type === 'color' ? 'background.color' : 'background.color1')}
          value={background.color}
          onChange={(color) => set({ color })}
        />
        {background.type !== 'color' && <ColorField label={t('background.color2')} value={background.color2} onChange={(color2) => set({ color2 })} />}
        {background.type !== 'color' && (
          <RangeField label={t('background.angle')} range='angle' unit='°' value={background.angle} onChange={(angle) => set({ angle })} />
        )}
      </Fields>
    </Section>
  );
}

/** The patterns that can be turned, which the sparkles and soft circles can't. */
const TURNED_DECORS: readonly Card['decor']['type'][] = ['dots', 'stripes', 'grid', 'waves'];

function DecorSection({ card: { decor }, set }: SectionProps<'decor'>) {
  const t = useTranslations('cardDesigner');
  const { options } = useTools();
  return (
    <Section title={t('sections.decor')}>
      <Fields>
        <ChoiceField
          label={t('decor.type')}
          value={decor.type}
          options={options.decors}
          optionLabel={(value) => t(`decor.types.${value}`)}
          onChange={(type) => set({ type })}
        />
        {decor.type !== 'none' && (
          <>
            <ColorField label={t('decor.color')} value={decor.color} onChange={(color) => set({ color })} />
            <RangeField label={t('decor.opacity')} range='decorOpacity' unit='%' value={decor.opacity} onChange={(opacity) => set({ opacity })} />
            <RangeField label={t('decor.size')} range='decorSize' unit='%' value={decor.size} onChange={(size) => set({ size })} />
            {TURNED_DECORS.includes(decor.type) && (
              <>
                <RangeField label={t('decor.spacing')} range='decorSpacing' unit='%' value={decor.spacing} onChange={(spacing) => set({ spacing })} />
                <RangeField label={t('decor.angle')} range='decorAngle' unit='°' value={decor.angle} onChange={(angle) => set({ angle })} />
              </>
            )}
            <RangeField label={t('decor.blur')} range='decorBlur' value={decor.blur} onChange={(blur) => set({ blur })} />
          </>
        )}
      </Fields>
    </Section>
  );
}

function PanelSection({ card: { panel }, set }: SectionProps<'panel'>) {
  const t = useTranslations('cardDesigner');
  const { options } = useTools();
  return (
    <Section title={t('sections.panel')}>
      <Fields>
        <SwitchField label={t('panel.enabled')} checked={panel.enabled} onChange={(enabled) => set({ enabled })}>
          <div className='flex flex-col gap-4'>
            <Fields>
              <ColorField label={t('panel.color')} value={panel.color} onChange={(color) => set({ color })} />
              <RangeField label={t('panel.opacity')} range='opacity' unit='%' value={panel.opacity} onChange={(opacity) => set({ opacity })} />
              <RangeField label={t('panel.radius')} range='panelRadius' value={panel.radius} onChange={(radius) => set({ radius })} />
              <RangeField label={t('panel.blur')} range='panelBlur' value={panel.blur} onChange={(blur) => set({ blur })} />
              <SwitchField label={t('panel.border')} checked={panel.border} onChange={(border) => set({ border })}>
                <Fields>
                  <ColorField label={t('panel.borderColor')} value={panel.borderColor} onChange={(borderColor) => set({ borderColor })} />
                  <RangeField
                    label={t('panel.borderOpacity')}
                    range='opacity'
                    unit='%'
                    value={panel.borderOpacity}
                    onChange={(borderOpacity) => set({ borderOpacity })}
                  />
                  <RangeField label={t('panel.borderWidth')} range='borderWidth' value={panel.borderWidth} onChange={(borderWidth) => set({ borderWidth })} />
                  <ChoiceField
                    label={t('panel.borderStyle')}
                    value={panel.borderStyle}
                    options={options.borderStyles}
                    optionLabel={(value) => t(`panel.borderStyles.${value}`)}
                    onChange={(borderStyle) => set({ borderStyle })}
                  />
                </Fields>
              </SwitchField>
              <SwitchField label={t('panel.shadow')} checked={panel.shadow} onChange={(shadow) => set({ shadow })}>
                <ShadowFields value={panel.shadowStyle} onChange={(shadowStyle) => set({ shadowStyle })} />
              </SwitchField>
            </Fields>
          </div>
        </SwitchField>
      </Fields>
    </Section>
  );
}

function AvatarSection({ card: { avatar }, set }: SectionProps<'avatar'>) {
  const t = useTranslations('cardDesigner');
  const { options } = useTools();
  return (
    <Section title={t('sections.avatar')}>
      <Fields>
        <SwitchField label={t('avatar.enabled')} checked={avatar.enabled} onChange={(enabled) => set({ enabled })}>
          <Fields>
            <ChoiceField
              label={t('avatar.image')}
              value={avatar.image}
              options={options.avatarImages}
              optionLabel={(value) => t(`avatar.images.${value}`)}
              onChange={(image) => set({ image })}
            />
            {avatar.image === 'url' && <LinkField label={t('background.url')} value={avatar.url} onChange={(url) => set({ url })} />}
            <RangeField label={t('avatar.size')} range='avatarSize' value={avatar.size} onChange={(size) => set({ size })} />
            <RangeField label={t('avatar.radius')} range='avatarRadius' unit='%' value={avatar.radius} onChange={(radius) => set({ radius })} />
            <SwitchField label={t('avatar.ring')} checked={avatar.ring} onChange={(ring) => set({ ring })}>
              <Fields>
                <ColorField label={t('avatar.ringColor')} value={avatar.ringColor} onChange={(ringColor) => set({ ringColor })} />
              </Fields>
            </SwitchField>
            <SwitchField label={t('avatar.shadow')} checked={avatar.shadow} onChange={(shadow) => set({ shadow })}>
              <ShadowFields value={avatar.shadowStyle} onChange={(shadowStyle) => set({ shadowStyle })} />
            </SwitchField>
          </Fields>
        </SwitchField>
      </Fields>
    </Section>
  );
}

function ProgressSection({ card, set }: SectionProps<'progress'>) {
  const t = useTranslations('cardDesigner.progress');
  const tools = useTools();
  const { options } = tools;
  const { progress } = card;
  return (
    <Section title={t('title')}>
      <SwitchField label={t('enabled')} checked={progress.enabled} onChange={(enabled) => set(enabled ? switchedOn('progress', card, tools) : { enabled })}>
        <Fields>
          <ChoiceField
            label={t('source')}
            value={progress.source}
            options={options.progressSources}
            optionLabel={(value) => t(`sources.${value}`)}
            onChange={(source) => set({ source })}
          />
          <TextInputField label={t('label')} value={progress.label} onChange={(label) => set({ label })} />
          {progress.source === 'numbers' && (
            <>
              <TextInputField label={t('value')} value={progress.value} onChange={(value) => set({ value })} />
              <TextInputField label={t('max')} value={progress.max} onChange={(max) => set({ max })} />
            </>
          )}
          <ColorField label={t('color')} value={progress.color} onChange={(color) => set({ color })} />
          <ColorField label={t('color2')} value={progress.color2} onChange={(color2) => set({ color2 })} />
          <RangeField label={t('height')} range='progressHeight' value={progress.height} onChange={(height) => set({ height })} />
          <RangeField label={t('radius')} range='badgeRadius' unit='%' value={progress.radius} onChange={(radius) => set({ radius })} />
          <ColorField label={t('trackColor')} value={progress.trackColor} onChange={(trackColor) => set({ trackColor })} />
          <RangeField label={t('trackOpacity')} range='opacity' unit='%' value={progress.trackOpacity} onChange={(trackOpacity) => set({ trackOpacity })} />
          <FontFields value={progress} onChange={set} />
          <RangeField label={t('labelSize')} range='textSize' value={progress.labelSize} onChange={(labelSize) => set({ labelSize })} />
          <ColorField label={t('labelColor')} value={progress.labelColor} onChange={(labelColor) => set({ labelColor })} />
        </Fields>
      </SwitchField>
    </Section>
  );
}

function BigNumberSection({ card, set }: SectionProps<'bigNumber'>) {
  const t = useTranslations('cardDesigner.bigNumber');
  const tools = useTools();
  const { bigNumber } = card;
  return (
    <Section title={t('title')}>
      <SwitchField label={t('enabled')} checked={bigNumber.enabled} onChange={(enabled) => set(enabled ? switchedOn('bigNumber', card, tools) : { enabled })}>
        <Fields>
          <TextInputField label={t('value')} value={bigNumber.value} onChange={(value) => set({ value })} />
          <TextInputField label={t('label')} value={bigNumber.label} onChange={(label) => set({ label })} />
          <FontFields value={bigNumber} onChange={set} />
          <RangeField label={t('size')} range='bigNumberSize' value={bigNumber.size} onChange={(size) => set({ size })} />
          <ColorField label={t('color')} value={bigNumber.color} onChange={(color) => set({ color })} />
          <RangeField label={t('labelSize')} range='textSize' value={bigNumber.labelSize} onChange={(labelSize) => set({ labelSize })} />
          <ColorField label={t('labelColor')} value={bigNumber.labelColor} onChange={(labelColor) => set({ labelColor })} />
        </Fields>
      </SwitchField>
    </Section>
  );
}

function ChipsSection({ card, set }: SectionProps<'chips'>) {
  const t = useTranslations('cardDesigner.chips');
  const tools = useTools();
  const { options } = tools;
  const { chips } = card;
  // An empty one is left out, so there's a field for each there can be
  const items = Array.from({ length: options.maxChips }, (_, index) => chips.items[index] ?? '');
  return (
    <Section title={t('title')}>
      <SwitchField label={t('enabled')} checked={chips.enabled} onChange={(enabled) => set(enabled ? switchedOn('chips', card, tools) : { enabled })}>
        <div className='flex flex-col gap-4'>
          <p className='text-muted-foreground'>{t('hint')}</p>
          <Fields>
            {items.map((item, index) => (
              <TextInputField
                key={index}
                label={t('item', { position: index + 1 })}
                value={item}
                onChange={(text) => set({ items: items.map((each, at) => (at === index ? text : each)) })}
              />
            ))}
            <FontFields value={chips} onChange={set} />
            <RangeField label={t('size')} range='textSize' value={chips.size} onChange={(size) => set({ size })} />
            <ColorField label={t('color')} value={chips.color} onChange={(color) => set({ color })} />
            <ColorField label={t('fill')} value={chips.fill} onChange={(fill) => set({ fill })} />
            <RangeField label={t('fillOpacity')} range='opacity' unit='%' value={chips.fillOpacity} onChange={(fillOpacity) => set({ fillOpacity })} />
            <RangeField label={t('radius')} range='badgeRadius' unit='%' value={chips.radius} onChange={(radius) => set({ radius })} />
          </Fields>
        </div>
      </SwitchField>
    </Section>
  );
}

function CornerSection({ card: { corner }, set }: SectionProps<'corner'>) {
  const t = useTranslations('cardDesigner');
  const { options } = useTools();
  return (
    <Section title={t('corner.title')}>
      <SwitchField label={t('corner.enabled')} checked={corner.enabled} onChange={(enabled) => set({ enabled })}>
        <Fields>
          <ChoiceField
            label={t('corner.image')}
            value={corner.image}
            options={options.cornerImages}
            optionLabel={(value) => t(`background.images.${value}`)}
            onChange={(image) => set({ image })}
          />
          {corner.image === 'url' && <LinkField label={t('background.url')} value={corner.url} onChange={(url) => set({ url })} />}
          <ChoiceField
            label={t('corner.position')}
            value={corner.position}
            options={options.corners}
            optionLabel={(value) => t(`corner.positions.${value}`)}
            onChange={(position) => set({ position })}
          />
          <RangeField label={t('corner.size')} range='cornerSize' value={corner.size} onChange={(size) => set({ size })} />
          <RangeField label={t('corner.radius')} range='avatarRadius' unit='%' value={corner.radius} onChange={(radius) => set({ radius })} />
          <RangeField label={t('corner.opacity')} range='opacity' unit='%' value={corner.opacity} onChange={(opacity) => set({ opacity })} />
        </Fields>
      </SwitchField>
    </Section>
  );
}

function LinesSection({ lines, onChange }: { lines: CardLine[]; onChange: (lines: CardLine[]) => void }) {
  const t = useTranslations('cardDesigner.lines');
  const { options, newLine, kind } = useTools();
  const change = (index: number, line: CardLine) => onChange(lines.map((each, at) => (at === index ? line : each)));
  const move = (index: number, by: number) => {
    const next = [...lines];
    const [line] = next.splice(index, 1);
    next.splice(index + by, 0, line!);
    onChange(next);
  };
  return (
    <Section title={t('title')} defaultOpen>
      <div className='flex flex-col gap-3'>
        <p className='text-muted-foreground'>{t(kind === 'custom' ? 'hintServer' : 'hint')}</p>
        {lines.map((line, index) => (
          <LineFields
            // Lines have no IDs of their own, and moving one keeps its fields with it this way as long as it's open
            key={index}
            line={line}
            position={index + 1}
            isFirst={index === 0}
            isLast={index === lines.length - 1}
            onChange={(changed) => change(index, changed)}
            onMove={(by) => move(index, by)}
            onRemove={() => onChange(lines.filter((_, at) => at !== index))}
          />
        ))}
        <div className='flex items-center justify-between gap-2'>
          <Button variant='outline' disabled={lines.length >= options.maxLines} onClick={() => onChange([...lines, structuredClone(newLine)])}>
            <Plus />
            {t('add')}
          </Button>
          <span className='text-muted-foreground'>{t('count', { count: lines.length, max: options.maxLines })}</span>
        </div>
      </div>
    </Section>
  );
}

interface LineFieldsProps {
  line: CardLine;
  position: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (line: CardLine) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}

function LineFields({ line, position, isFirst, isLast, onChange, onMove, onRemove }: LineFieldsProps) {
  const t = useTranslations('cardDesigner.lines');
  const set = (changes: Partial<CardLine>) => onChange({ ...line, ...changes });
  return (
    <Collapsible className='group/line rounded-lg border'>
      <div className='flex items-center gap-1 p-1 pl-3'>
        <CollapsibleTrigger className='flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left outline-none focus-visible:underline'>
          <ChevronDown className='size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/line:rotate-180' />
          <span className='truncate'>{line.text || t('empty', { position })}</span>
        </CollapsibleTrigger>
        <Button variant='ghost' size='icon-sm' aria-label={t('up', { position })} disabled={isFirst} onClick={() => onMove(-1)}>
          <ArrowUp />
        </Button>
        <Button variant='ghost' size='icon-sm' aria-label={t('down', { position })} disabled={isLast} onClick={() => onMove(1)}>
          <ArrowDown />
        </Button>
        <Button variant='ghost' size='icon-sm' aria-label={t('remove', { position })} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
      <CollapsibleContent className='flex flex-col gap-4 border-t p-3'>
        <TextInputField label={t('text')} value={line.text} onChange={(text) => set({ text })} />
        <Fields>
          <FontFields value={line} onChange={set} />
          <RangeField label={t('size')} range='lineSize' value={line.size} onChange={(size) => set({ size })} />
          <ColorField label={t('color')} value={line.color} onChange={(color) => set({ color })} />
          <RangeField label={t('opacity')} range='lineOpacity' unit='%' value={line.opacity} onChange={(opacity) => set({ opacity })} />
          <RangeField label={t('spacing')} range='letterSpacing' value={line.spacing} onChange={(spacing) => set({ spacing })} />
          {!line.badge && (
            <RangeField label={t('lineHeight')} range='lineHeight' unit='%' value={line.lineHeight} onChange={(lineHeight) => set({ lineHeight })} />
          )}
          <div className='flex flex-wrap items-end gap-2'>
            <Toggle variant='outline' pressed={line.italic} onPressedChange={(italic) => set({ italic })}>
              {t('italic')}
            </Toggle>
            <Toggle variant='outline' pressed={line.uppercase} onPressedChange={(uppercase) => set({ uppercase })}>
              {t('uppercase')}
            </Toggle>
          </div>
          <RangeField label={t('outlineWidth')} range='outlineWidth' value={line.outlineWidth} onChange={(outlineWidth) => set({ outlineWidth })} />
          {line.outlineWidth > 0 && <ColorField label={t('outlineColor')} value={line.outlineColor} onChange={(outlineColor) => set({ outlineColor })} />}
          <SwitchField label={t('badge')} checked={line.badge} onChange={(badge) => set({ badge })}>
            <Fields>
              <ColorField label={t('badgeColor')} value={line.badgeColor} onChange={(badgeColor) => set({ badgeColor })} />
              <RangeField label={t('badgeOpacity')} range='lineOpacity' unit='%' value={line.badgeOpacity} onChange={(badgeOpacity) => set({ badgeOpacity })} />
              <RangeField label={t('badgeRadius')} range='badgeRadius' unit='%' value={line.badgeRadius} onChange={(badgeRadius) => set({ badgeRadius })} />
              <RangeField
                label={t('badgePaddingX')}
                range='badgePaddingX'
                unit='%'
                value={line.badgePaddingX}
                onChange={(badgePaddingX) => set({ badgePaddingX })}
              />
              <RangeField
                label={t('badgePaddingY')}
                range='badgePaddingY'
                unit='%'
                value={line.badgePaddingY}
                onChange={(badgePaddingY) => set({ badgePaddingY })}
              />
            </Fields>
          </SwitchField>
          <SwitchField label={t('shadow')} checked={line.shadow} onChange={(shadow) => set({ shadow })}>
            <ShadowFields value={line.shadowStyle} onChange={(shadowStyle) => set({ shadowStyle })} />
          </SwitchField>
        </Fields>
      </CollapsibleContent>
    </Collapsible>
  );
}

import type { Component } from 'vue';
import { AlignLeft, List, Ruler, ToggleLeft } from '@lucide/vue';
import type { AttributeType } from '@sagrada-familia/contracts';

export interface AttributeTypeMeta {
  value: AttributeType;
  label: string;
  pluralLabel: string;
  hint: string;
  icon: Component;
  badgeClass: string;
  activeCardClass: string;
  iconWrapClass: string;
  placeholderName: string;
  placeholderSlug: string;
}

export const ATTRIBUTE_TYPE_META: Record<AttributeType, AttributeTypeMeta> = {
  options: {
    value: 'options',
    label: 'Opções',
    pluralLabel: 'Opções',
    hint: 'Lista predefinida',
    icon: List,
    badgeClass: 'border-sky-700/25 bg-sky-600/10 text-sky-800',
    activeCardClass: 'border-sky-700/60 bg-sky-600/10 ring-1 ring-sky-700/25 text-foreground',
    iconWrapClass: 'bg-sky-600/15 border-sky-700/30 text-sky-800',
    placeholderName: 'Ex.: Material',
    placeholderSlug: 'material'
  },
  free_text: {
    value: 'free_text',
    label: 'Texto livre',
    pluralLabel: 'Texto livre',
    hint: 'Campo aberto',
    icon: AlignLeft,
    badgeClass: 'border-violet-700/25 bg-violet-600/10 text-violet-800',
    activeCardClass: 'border-violet-700/60 bg-violet-600/10 ring-1 ring-violet-700/25 text-foreground',
    iconWrapClass: 'bg-violet-600/15 border-violet-700/30 text-violet-800',
    placeholderName: 'Ex.: Ingredientes',
    placeholderSlug: 'ingredientes'
  },
  numeric: {
    value: 'numeric',
    label: 'Numérico',
    pluralLabel: 'Numéricos',
    hint: 'Medida ou valor',
    icon: Ruler,
    badgeClass: 'border-emerald-700/25 bg-emerald-600/10 text-emerald-800',
    activeCardClass: 'border-emerald-700/60 bg-emerald-600/10 ring-1 ring-emerald-700/25 text-foreground',
    iconWrapClass: 'bg-emerald-600/15 border-emerald-700/30 text-emerald-800',
    placeholderName: 'Ex.: Altura',
    placeholderSlug: 'altura'
  },
  boolean: {
    value: 'boolean',
    label: 'Booleano',
    pluralLabel: 'Booleanos',
    hint: 'Duas opções',
    icon: ToggleLeft,
    badgeClass: 'border-amber-700/25 bg-amber-600/10 text-amber-800',
    activeCardClass: 'border-amber-700/60 bg-amber-600/10 ring-1 ring-amber-700/25 text-foreground',
    iconWrapClass: 'bg-amber-600/15 border-amber-700/30 text-amber-800',
    placeholderName: 'Ex.: Com Zíper',
    placeholderSlug: 'com-ziper'
  }
};

export const ATTRIBUTE_TYPE_OPTIONS: AttributeTypeMeta[] = [
  ATTRIBUTE_TYPE_META.free_text,
  ATTRIBUTE_TYPE_META.options,
  ATTRIBUTE_TYPE_META.numeric,
  ATTRIBUTE_TYPE_META.boolean
];

export const NUMERIC_UNIT_SUGGESTIONS = [ 'cm', 'mm', 'g', 'kg', 'ml', 'un.' ] as const;

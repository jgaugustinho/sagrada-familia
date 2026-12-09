import type { Component } from 'vue';
import { CalendarDays, Cross, HandHeart } from '@lucide/vue';
import type { TagGroup } from '@sagrada-familia/contracts';

export interface TagGroupMeta {
  value: TagGroup;
  label: string;
  singularLabel: string;
  hint: string;
  icon: Component;
  badgeClass: string;
  activeCardClass: string;
  iconWrapClass: string;
  placeholderName: string;
  placeholderSlug: string;
  placeholderAlias: string;
}

export const TAG_GROUP_META: Record<TagGroup, TagGroupMeta> = {
  devotion: {
    value: 'devotion',
    label: 'Devoções',
    singularLabel: 'Devoção',
    hint: 'Santos & títulos',
    icon: HandHeart,
    badgeClass: 'border-sky-700/25 bg-sky-600/10 text-sky-800',
    activeCardClass: 'border-sky-700/60 bg-sky-600/10 ring-1 ring-sky-700/25 text-foreground',
    iconWrapClass: 'bg-sky-600/15 border-sky-700/30 text-sky-800',
    placeholderName: 'Ex.: São Bento',
    placeholderSlug: 'sao-bento',
    placeholderAlias: 'Ex.: Medalha Milagrosa, Padre Pio...'
  },
  sacrament: {
    value: 'sacrament',
    label: 'Sacramentos',
    singularLabel: 'Sacramento',
    hint: 'Ritos & celebrações',
    icon: Cross,
    badgeClass: 'border-emerald-700/25 bg-emerald-600/10 text-emerald-800',
    activeCardClass: 'border-emerald-700/60 bg-emerald-600/10 ring-1 ring-emerald-700/25 text-foreground',
    iconWrapClass: 'bg-emerald-600/15 border-emerald-700/30 text-emerald-800',
    placeholderName: 'Ex.: Batismo',
    placeholderSlug: 'batismo',
    placeholderAlias: 'Ex.: Batizado, Matrimônio, Primeira Comunhão...'
  },
  seasonal: {
    value: 'seasonal',
    label: 'Sazonalidade',
    singularLabel: 'Sazonalidade',
    hint: 'Tempo litúrgico',
    icon: CalendarDays,
    badgeClass: 'border-rose-700/25 bg-rose-600/10 text-rose-800',
    activeCardClass: 'border-rose-700/60 bg-rose-600/10 ring-1 ring-rose-700/25 text-foreground',
    iconWrapClass: 'bg-rose-600/15 border-rose-700/30 text-rose-800',
    placeholderName: 'Ex.: Natal',
    placeholderSlug: 'natal',
    placeholderAlias: 'Ex.: Presépio, Semana Santa, Via Sacra...'
  }
};

export const TAG_GROUP_OPTIONS: TagGroupMeta[] = [
  TAG_GROUP_META.devotion,
  TAG_GROUP_META.sacrament,
  TAG_GROUP_META.seasonal
];
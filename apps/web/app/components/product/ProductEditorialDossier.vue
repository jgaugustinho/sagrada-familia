<template>
  <section id="detalhes-da-peca" class="w-full bg-surface border-y border-gold-light/25 py-14 sm:py-20" aria-labelledby="product-dossier-heading">
    <div class="container mx-auto px-4">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-y-8 lg:gap-x-12 items-start">
        <!-- Mobile 1st / Desktop Left: Full Editorial Description -->
        <div class="lg:col-span-7" v-reveal>
          <span class="block text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark mb-2">
            † Curadoria Sagrada Família
          </span>

          <h2 id="product-dossier-heading" class="font-serif text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-foreground">
            Sobre a Peça
          </h2>

          <div class="mt-5 space-y-4 text-sm sm:text-[15.5px] leading-relaxed text-foreground/85">
            <p v-for="( paragraph, index ) in detail.fullDescriptionParagraphs" :key="index">
              {{ paragraph }}
            </p>
          </div>
        </div>

        <!-- Mobile 2nd / Desktop Right: Technical Details Dossier -->
        <div class="lg:col-span-5" v-reveal="{ delay: 100 }">
          <div class="rounded-2xl bg-card border border-gold-light/40 shadow-warm-sm p-6 sm:p-7">
            <div class="pb-4 mb-2 border-b border-gold-light/30">
              <h3 class="font-serif text-2xl font-semibold text-foreground">
                Ficha Técnica
              </h3>
            </div>

            <dl class="divide-y divide-border/75 text-xs sm:text-sm">
              <div class="py-3 flex items-baseline justify-between gap-4" v-for="spec in activeSpecs" :key="spec.label">
                <dt class="text-muted-foreground font-medium shrink-0">
                  {{ spec.label }}
                </dt>
                <dd class="text-foreground font-medium text-right tabular-nums">
                  {{ spec.value }}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
  import type { ProductEditorialDetail, ProductTechnicalSpec } from '@/data/product-details';

  defineProps<{
    detail: ProductEditorialDetail;
    activeSpecs: ProductTechnicalSpec[];
  }>();
</script>

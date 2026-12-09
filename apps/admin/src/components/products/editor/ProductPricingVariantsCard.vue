<template>
  <Card id="section-pricing" class="bg-card/95 border-gold-light/35 shadow-warm-sm py-0 gap-0">
    <CardHeader class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-t-xl border-b border-gold-light/25 bg-dark text-background px-6 py-3.5">
      <div class="flex items-center gap-3 min-w-0">
        <span class="size-8 rounded-xl bg-gold-bright/15 border border-gold-bright/35 text-gold-bright flex items-center justify-center shrink-0" aria-hidden="true">
          <CircleDollarSign class="size-4" />
        </span>

        <CardTitle class="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-snug text-background truncate">
          Preços, Inventário e Variações
        </CardTitle>
      </div>

      <div class="flex items-center gap-3 shrink-0 rounded-xl border border-gold-bright/30 bg-background/10 px-3 py-1.5">
        <Label for="product-has-variants" class="text-xs font-semibold text-background cursor-pointer">
          Possui variações
        </Label>

        <Switch id="product-has-variants" class="data-[state=checked]:bg-gold-bright data-[state=unchecked]:bg-background/25" :model-value="hasVariants" @update:model-value="emit( 'update:hasVariants', Boolean( $event ) )" />
      </div>
    </CardHeader>

    <CardContent class="p-6 space-y-5">
      <p class="text-xs text-muted-foreground leading-relaxed">
        {{ hasVariants ? 'Defina preço, estoque, SKU, nome e fotos de cada variação diretamente na lista abaixo.' : 'Configure preço de venda, SKU e estoque, ou ative variações para tamanho, acabamento ou cor.' }}
      </p>

      <!-- Simple Product Mode: Price + PIX/Discount + SKU + Stock -->
      <div class="space-y-5" v-if="!hasVariants">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div class="space-y-1.5 sm:col-span-4">
            <div class="flex items-center justify-between gap-2 min-h-4">
              <Label for="product-price-cents" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Preço de venda (Por) <span class="text-destructive">*</span>
              </Label>
            </div>

            <CurrencyCentsInput id="product-price-cents" placeholder="189,90" :invalid="Boolean( errors.priceCents )" :model-value="priceCents" @update:model-value="emit( 'update:priceCents', $event )" />

            <p class="text-xs font-medium text-destructive" v-if="errors.priceCents">
              {{ errors.priceCents }}
            </p>
          </div>

          <div class="space-y-1.5 sm:col-span-4">
            <div class="flex flex-wrap items-center justify-between gap-1.5 min-h-4">
              <Label for="product-compare-price-cents" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Preço antigo (De)
              </Label>

              <Badge variant="outline" class="rounded-full border-gold-light bg-card px-2 py-0 text-[10px] font-semibold text-gold-dark tabular-nums" v-if="discountPercent !== null">
                <Tag class="size-2.5" aria-hidden="true" />
                -{{ discountPercent }}% OFF
              </Badge>
            </div>

            <CurrencyCentsInput id="product-compare-price-cents" placeholder="Opcional" :clearable="true" :invalid="Boolean( errors.compareAtPriceCents ) || isCompareAtInvalid" :model-value="compareAtPriceCents" @update:model-value="emit( 'update:compareAtPriceCents', $event )" />

            <p class="text-xs font-medium text-amber-800" v-if="errors.compareAtPriceCents || isCompareAtInvalid">
              {{ errors.compareAtPriceCents || 'O preço antigo deve ser maior que o preço de venda.' }}
            </p>
          </div>

          <!-- Inline PIX Discount Badge -->
          <div class="space-y-1.5 sm:col-span-4">
            <div class="flex flex-wrap items-center justify-between gap-1.5 min-h-4">
              <span class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                À vista no PIX
              </span>

              <Badge variant="outline" class="rounded-full border-gold-light bg-surface/80 px-2 py-0 text-[10px] font-semibold text-gold-dark tabular-nums">
                5% OFF
              </Badge>
            </div>

            <div class="h-10 rounded-xl border border-gold-light/40 bg-surface/45 px-3.5 flex items-center justify-between gap-2 text-xs">
              <span class="text-muted-foreground">Valor PIX</span>

              <strong class="text-sm font-semibold text-gold-dark tabular-nums">
                {{ priceCents && priceCents > 0 ? formatCurrencyCents( getPixPriceCents( priceCents ) ) : '—' }}
              </strong>
            </div>
          </div>
        </div>

        <!-- Simple Product Editable Stock + SKU -->
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-1">
          <div class="space-y-1.5 sm:col-span-5">
            <div class="flex items-center justify-between gap-2">
              <Label for="product-stock" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Estoque disponível
              </Label>

              <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="simpleStockMeta.badgeClass">
                <span class="size-1.5 rounded-full" aria-hidden="true" :class="simpleStockMeta.dotClass" />
                {{ simpleStockMeta.label }}
              </Badge>
            </div>

            <InputGroup class="h-10" :class="errors.stock ? 'border-destructive focus-within:ring-destructive/30' : ''">
              <InputGroupInput id="product-stock" type="number" min="0" step="1" inputmode="numeric" placeholder="Sem controle" class="tabular-nums" :model-value="stock === null ? '' : String( stock )" @update:model-value="handleSimpleStockInput" />

              <InputGroupAddon align="inline-end" v-if="stock !== null">
                <InputGroupText>un.</InputGroupText>

                <InputGroupButton aria-label="Remover controle de estoque" @click="emit( 'update:stock', null )">
                  <X class="size-3.5" aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>

            <p class="text-xs font-medium text-destructive" v-if="errors.stock">
              {{ errors.stock }}
            </p>

            <p class="text-[11px] text-muted-foreground" v-else>
              Deixe vazio para não controlar o estoque.
            </p>
          </div>

          <div class="space-y-1.5 sm:col-span-7">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Label for="product-sku" class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                SKU do produto <span class="text-destructive">*</span>
              </Label>

              <div class="flex items-center gap-2">
                <Badge variant="outline" class="rounded-full px-2 py-0 text-[10px] font-semibold" :class="isSkuManual ? 'border-gold-light bg-surface text-foreground' : 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800'">
                  {{ isSkuManual ? 'Manual' : 'Automático' }}
                </Badge>

                <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" @click="emit( 'regenerateSku' )">
                  <RotateCcw class="size-3" aria-hidden="true" />
                  <span>Gerar novo</span>
                </button>
              </div>
            </div>

            <Input id="product-sku" type="text" placeholder="SF-IMG-037" class="h-10 rounded-xl border-gold-light/50 bg-background font-mono uppercase text-xs sm:text-sm" :class="errors.sku ? 'border-destructive focus-visible:ring-destructive/30' : ''" :model-value="sku" @update:model-value="emit( 'update:skuManual', $event )" />

            <p class="text-xs font-medium text-destructive" v-if="errors.sku">
              {{ errors.sku }}
            </p>
          </div>
        </div>
      </div>

      <!-- Variants Mode: Single Attribute Builder + Variant Cards -->
      <div id="section-variants" class="space-y-6" v-else>
        <!-- 1. Single Variation Attribute & Options Builder -->
        <div class="space-y-4">
          <div class="space-y-0.5">
            <p class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Atributo de variação
            </p>
            <p class="text-xs text-muted-foreground">
              Escolha 1 atributo (ex.: Tamanho, Acabamento ou Cor) e adicione as opções abaixo.
            </p>
          </div>

          <!-- Add or Create Single Variation Attribute (shown only when none selected) -->
          <div class="max-w-md" v-if="!assignedEntry">
            <Popover :open="isAttrDropdownOpen" @update:open="isAttrDropdownOpen = $event">
              <PopoverAnchor :as-child="true">
                <div ref="attrAnchorRef">
                  <InputGroup class="h-10">
                    <InputGroupAddon align="inline-start">
                      <Layers class="size-3.5" aria-hidden="true" />
                    </InputGroupAddon>

                    <InputGroupInput type="text" aria-label="Adicionar ou criar atributo de variação" placeholder="Adicionar ou criar atributo (ex.: Tamanho, Acabamento, Cor)..." class="text-xs sm:text-sm" :model-value="attrQuery" @update:model-value="handleAttrQueryInput" @focus="openAttributeDropdown" @click="openAttributeDropdown" @keydown.enter.prevent="handleAttrEnter" @keydown.escape="isAttrDropdownOpen = false" />

                    <InputGroupAddon align="inline-end" v-if="attrQuery.trim().length > 0">
                      <InputGroupButton aria-label="Limpar busca de atributo" @click="attrQuery = ''">
                        <X class="size-3.5" aria-hidden="true" />
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              </PopoverAnchor>

              <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-60 overflow-y-auto p-1.5 space-y-1" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleAttrInteractOutside">
                <button type="button" class="w-full flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-2 text-left text-xs font-semibold text-gold-dark hover:bg-primary/20 transition-colors cursor-pointer" v-if="canCreateInlineAttribute" @click="handleCreateInlineAttribute">
                  <Plus class="size-3.5 shrink-0" aria-hidden="true" />
                  <span class="truncate">Criar atributo "{{ attrQuery.trim() }}"</span>
                </button>

                <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer" v-for="attr in filteredCatalogAttributes" :key="attr.id" :class="isAssignedVariantAttr( attr.id ) ? 'bg-surface/65 font-semibold text-gold-dark' : 'text-foreground hover:bg-surface/80'" @click="selectOrMoveVariantAttribute( attr.id )">
                  <span class="truncate">{{ attr.name }}</span>

                  <Badge variant="outline" class="rounded-full border-gold-light/60 bg-background px-1.5 py-0 text-[9px] font-semibold text-gold-dark" v-if="isFilterAttribute( attr.id )">
                    Mover dos filtros
                  </Badge>

                  <Check class="size-3.5 text-gold-dark shrink-0" aria-hidden="true" v-else-if="isAssignedVariantAttr( attr.id )" />
                  <Plus class="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" v-else />
                </button>
              </PopoverContent>
            </Popover>
          </div>

          <!-- Assigned Single Variation Attribute Block -->
          <div class="rounded-xl border border-gold-light/40 bg-background/85 p-4 space-y-3" v-else>
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xs font-semibold uppercase tracking-[0.12em] text-gold-dark truncate">
                  {{ assignedEntry.attribute.name }}
                </span>

                <Badge variant="outline" class="rounded-full border-gold-light/50 bg-card px-2 py-0 text-[10px] font-semibold tabular-nums">
                  {{ assignedEntry.selectedValues.length }}
                </Badge>
              </div>

              <button type="button" class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer" :aria-label="`Remover atributo ${ assignedEntry.attribute.name } das variações`" @click="removeVariantAttribute( assignedEntry.attribute.id )">
                <Trash2 class="size-3.5" aria-hidden="true" />
                <span>Trocar atributo</span>
              </button>
            </div>

            <!-- Selected Options -->
            <div class="flex flex-wrap gap-1.5" v-if="assignedEntry.selectedValues.length > 0">
              <span class="inline-flex items-center gap-1.5 rounded-full border border-gold-light/60 bg-surface/75 px-2.5 py-0.5 text-xs font-medium text-foreground" v-for="val in assignedEntry.selectedValues" :key="val.id">
                <span class="size-2.5 rounded-full border border-black/15 shrink-0" aria-hidden="true" v-if="val.swatchHex" :style="{ backgroundColor: val.swatchHex }" />
                <span>{{ val.label }}</span>

                <button type="button" class="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" :aria-label="`Remover opção ${ val.label }`" @click="removeOptionValue( assignedEntry.attribute.id, val.id )">
                  <X class="size-3" aria-hidden="true" />
                </button>
              </span>
            </div>

            <!-- Option Autocomplete + Inline Create (Portal Popover) -->
            <Popover :open="isValueDropdownOpen" @update:open="handleValuePopoverOpenChange( $event )">
              <PopoverAnchor :as-child="true">
                <div ref="valueAnchorRef">
                  <Input type="text" placeholder="Buscar ou criar opção (ex.: 30 cm, Ouro)..." class="h-9 rounded-xl border-gold-light/45 bg-card text-xs" :aria-label="`Adicionar opção para ${ assignedEntry.attribute.name }`" :model-value="valueQuery" @update:model-value="handleValueQueryInput( $event )" @focus="openValueDropdown" @click="openValueDropdown" @keydown.enter.prevent="handleValueEnter( assignedEntry.attribute )" @keydown.escape="isValueDropdownOpen = false" />
                </div>
              </PopoverAnchor>

              <PopoverContent position-strategy="fixed" align="start" class="!w-[var(--reka-popover-trigger-width)] max-h-48 overflow-y-auto p-1.5 space-y-0.5" :disable-animation="true" :side-offset="6" :collision-padding="16" @open-auto-focus.prevent @close-auto-focus.prevent @interact-outside="handleValueInteractOutside">
                <button type="button" class="w-full flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-left text-xs font-semibold text-gold-dark hover:bg-primary/20 transition-colors cursor-pointer" v-if="canCreateInlineValue( assignedEntry.attribute )" @click="handleCreateInlineOption( assignedEntry.attribute.id )">
                  <Plus class="size-3 shrink-0" aria-hidden="true" />
                  <span class="truncate">Criar opção "{{ valueQuery.trim() }}"</span>
                </button>

                <button type="button" class="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-surface/80 transition-colors cursor-pointer" v-for="val in filterAvailableAttributeValues( assignedEntry.attribute, assignedEntry.assignment.valueIds, valueQuery )" :key="val.id" @click="addOptionValue( assignedEntry.attribute.id, val.id )">
                  <span class="flex items-center gap-2 min-w-0">
                    <span class="size-2.5 rounded-full border border-black/15 shrink-0" aria-hidden="true" v-if="val.swatchHex" :style="{ backgroundColor: val.swatchHex }" />
                    <span class="truncate">{{ val.label }}</span>
                  </span>
                  <Plus class="size-3 text-muted-foreground shrink-0" aria-hidden="true" />
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <!-- Validation Error -->
        <p class="text-xs font-medium text-destructive" v-if="errors.variants">
          {{ errors.variants }}
        </p>

        <!-- 2. Bulk Bar + Variant Cards -->
        <div class="space-y-3.5" v-if="variants.length > 0">
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-light/35 bg-surface/45 px-4 py-2.5">
            <div class="flex flex-wrap items-center gap-2.5 text-xs text-foreground">
              <span>
                <strong class="font-semibold tabular-nums">{{ activeVariantCount }}</strong> de
                <strong class="font-semibold tabular-nums">{{ variants.length }}</strong>
                {{ variants.length === 1 ? 'variação ativa' : 'variações ativas' }}
              </span>

              <Badge variant="outline" class="rounded-full px-2 py-0 text-[11px] font-semibold" :class="totalStockMeta.badgeClass">
                <span class="size-1.5 rounded-full" aria-hidden="true" :class="totalStockMeta.dotClass" />
                {{ effectiveStock === null ? 'Sem controle de estoque' : `Estoque somado: ${ effectiveStock } un.` }}
              </Badge>

              <span class="text-muted-foreground tabular-nums" v-if="priceRange.hasRange">
                Faixa: <strong class="font-semibold text-foreground">{{ formatCurrencyCents( priceRange.minCents ) }} &ndash; {{ formatCurrencyCents( priceRange.maxCents ) }}</strong>
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-2 rounded-lg border border-gold-light/55 bg-card px-2.5 h-8">
                <Label for="variants-track-stock" class="text-xs font-semibold text-foreground cursor-pointer">
                  Controlar estoque
                </Label>

                <Switch id="variants-track-stock" :model-value="trackStock" @update:model-value="emit( 'update:trackStock', Boolean( $event ) )" />
              </div>

              <Popover v-model:open="bulkPricePopoverOpen">
                <PopoverTrigger :as-child="true">
                  <Button type="button" variant="outline" size="sm" class="h-8 rounded-lg border-gold-light/55 bg-card text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer">
                    <span>Definir preço em todas</span>
                  </Button>
                </PopoverTrigger>

                <PopoverContent align="end" class="w-72 p-3 space-y-2.5">
                  <p class="text-xs font-semibold text-foreground">
                    Aplicar preço de venda para todas as variações
                  </p>

                  <div class="flex items-center gap-2">
                    <CurrencyCentsInput size="sm" placeholder="189,90" aria-label="Preço em lote para variações" v-model="bulkPriceInput" />

                    <Button type="button" size="sm" class="h-9 rounded-lg bg-primary text-primary-foreground hover:bg-gold-dark font-semibold text-xs cursor-pointer shrink-0" :disabled="!bulkPriceInput || bulkPriceInput <= 0" @click="applyBulkPrice">
                      Aplicar
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Popover v-if="trackStock" v-model:open="bulkStockPopoverOpen">
                <PopoverTrigger :as-child="true">
                  <Button type="button" variant="outline" size="sm" class="h-8 rounded-lg border-gold-light/55 bg-card text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer">
                    <span>Definir estoque em todas</span>
                  </Button>
                </PopoverTrigger>

                <PopoverContent align="end" class="w-64 p-3 space-y-2.5">
                  <p class="text-xs font-semibold text-foreground">
                    Aplicar estoque para todas as variações
                  </p>

                  <div class="flex items-center gap-2">
                    <Input type="number" min="0" step="1" inputmode="numeric" aria-label="Estoque em lote para variações" class="h-9 rounded-lg border-gold-light/50 tabular-nums" v-model="bulkStockInput" />

                    <Button type="button" size="sm" class="h-9 rounded-lg bg-primary text-primary-foreground hover:bg-gold-dark font-semibold text-xs cursor-pointer" @click="applyBulkStock">
                      Aplicar
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Button type="button" variant="outline" size="sm" class="h-8 rounded-lg border-gold-light/55 bg-card text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark cursor-pointer" @click="emit( 'setAllActive', activeVariantCount < variants.length )">
                {{ activeVariantCount < variants.length ? 'Ativar todas' : 'Pausar todas' }}
              </Button>
            </div>
          </div>

          <!-- Variant Cards List -->
          <ul class="space-y-3.5" aria-label="Lista de variações geradas">
            <li class="rounded-2xl border p-4 space-y-4 transition-colors" v-for="variant in variants" :key="variant.id" :class="variant.isActive ? 'border-gold-light/45 bg-background/90' : 'border-gold-light/25 bg-surface/35 opacity-80'">
              <!-- Card Top Header -->
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <button type="button" class="relative size-12 rounded-xl border border-gold-light/45 bg-white overflow-hidden shrink-0 shadow-warm-sm hover:border-primary transition-colors cursor-pointer" :aria-label="`Expandir nome e fotos de ${ variant.optionSummary }`" @click="toggleVariantExpanded( variant.id )">
                    <img class="size-full object-cover" v-if="getVariantPrimaryImageUrl( variant.id )" :src="getVariantPrimaryImageUrl( variant.id )" :alt="getVariantDisplayName( productName, variant )" />
                    <ImageIcon class="size-5 text-muted-foreground/50 m-auto" aria-hidden="true" v-else />

                    <span class="absolute bottom-0.5 right-0.5 rounded-full bg-primary px-1.5 py-0 text-[9px] font-semibold text-primary-foreground tabular-nums" v-if="getVariantExclusiveCount( variant.id ) > 0">
                      +{{ getVariantExclusiveCount( variant.id ) }}
                    </span>
                  </button>

                  <div class="min-w-0 flex-1 space-y-0.5">
                    <p class="text-sm font-semibold text-foreground truncate">
                      {{ variant.optionSummary }}
                    </p>

                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span class="text-xs text-muted-foreground truncate">
                        {{ getVariantDisplayName( productName, variant ) }}
                      </span>

                      <Badge variant="outline" class="rounded-full px-1.5 py-0 text-[10px] font-semibold shrink-0" :class="variant.nameOverride === null ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-800' : 'border-gold-light bg-surface text-gold-dark'">
                        {{ variant.nameOverride === null ? 'Nome herdado' : 'Nome editado' }}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-3 shrink-0">
                  <button type="button" class="inline-flex items-center gap-1.5 rounded-xl border border-gold-light/55 bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface hover:text-gold-dark transition-colors cursor-pointer" :aria-expanded="isVariantExpanded( variant.id )" @click="toggleVariantExpanded( variant.id )">
                    <ImagePlus class="size-3.5 text-gold-dark" aria-hidden="true" />
                    <span>Nome &amp; Fotos</span>
                    <Badge variant="outline" class="rounded-full border-primary/40 bg-primary/10 px-1.5 py-0 text-[10px] font-semibold text-gold-dark tabular-nums" v-if="getVariantExclusiveCount( variant.id ) > 0">
                      {{ getVariantExclusiveCount( variant.id ) }}
                    </Badge>
                    <ChevronDown class="size-3.5 transition-transform duration-150 motion-reduce:transition-none" aria-hidden="true" :class="isVariantExpanded( variant.id ) ? 'rotate-180 text-gold-dark' : ''" />
                  </button>

                  <div class="flex items-center gap-2 pl-3 border-l border-gold-light/30">
                    <span class="text-xs font-medium" :class="variant.isActive ? 'text-foreground' : 'text-muted-foreground'">
                      {{ variant.isActive ? 'Ativa' : 'Pausada' }}
                    </span>

                    <Switch :aria-label="`Ativar ou pausar variação ${ variant.optionSummary }`" :model-value="variant.isActive" @update:model-value="updateVariantActive( variant.id, Boolean( $event ) )" />
                  </div>
                </div>
              </div>

              <!-- 3 or 4-Column Fields Grid: Preço (Por) | Preço antigo (De) | Estoque (when tracked) | SKU -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" :class="trackStock ? 'lg:grid-cols-4' : 'lg:grid-cols-3'">
                <div class="space-y-1">
                  <Label class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Preço (Por) <span class="text-destructive">*</span>
                  </Label>

                  <CurrencyCentsInput size="sm" placeholder="189,90" :aria-label="`Preço da variação ${ variant.optionSummary }`" :model-value="variant.priceCentsOverride" @update:model-value="updateVariantPrice( variant.id, $event )" />
                </div>

                <div class="space-y-1">
                  <Label class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Preço antigo (De)
                  </Label>

                  <CurrencyCentsInput size="sm" placeholder="Opcional" :clearable="true" :aria-label="`Preço antigo da variação ${ variant.optionSummary }`" :invalid="isVariantCompareAtInvalid( variant )" :model-value="variant.compareAtPriceCentsOverride ?? null" @update:model-value="updateVariantCompareAtPrice( variant.id, $event )" />
                </div>

                <div class="space-y-1" v-if="trackStock">
                  <Label class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Estoque
                  </Label>

                  <InputGroup class="h-9">
                    <InputGroupInput type="number" min="0" step="1" inputmode="numeric" class="tabular-nums text-xs" :aria-label="`Estoque da variação ${ variant.optionSummary }`" :model-value="String( variant.stock ?? 0 )" @update:model-value="updateVariantStock( variant.id, $event )" />

                    <InputGroupAddon align="inline-end">
                      <InputGroupText class="text-[11px]">un.</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </div>

                <div class="space-y-1">
                  <Label class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    SKU
                  </Label>

                  <Input type="text" placeholder="SKU-VAR" class="h-9 rounded-lg border-gold-light/50 bg-card font-mono uppercase text-xs" :aria-label="`SKU da variação ${ variant.optionSummary }`" :model-value="variant.sku" @update:model-value="updateVariantSku( variant.id, $event )" />
                </div>
              </div>

              <!-- Expandable Drawer: Custom Name + Exclusive Variant Images -->
              <div class="border-t border-gold-light/25 pt-4 space-y-4" v-if="isVariantExpanded( variant.id )">
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <Label class="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      Nome personalizado da variação
                    </Label>

                    <button type="button" class="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-primary transition-colors cursor-pointer" v-if="variant.nameOverride !== null" @click="updateVariantName( variant, '' )">
                      <RotateCcw class="size-3" aria-hidden="true" />
                      <span>Restaurar padrão ({{ getInheritedName( variant ) }})</span>
                    </button>
                  </div>

                  <Input type="text" class="h-9 rounded-xl border-gold-light/50 bg-card text-sm" :placeholder="getInheritedName( variant )" :model-value="variant.nameOverride ?? getInheritedName( variant )" @update:model-value="updateVariantName( variant, $event )" />
                </div>

                <!-- Exclusive Images for this Variant -->
                <div class="rounded-xl border border-gold-light/30 bg-card/75 p-3.5 space-y-3">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="space-y-0.5">
                      <p class="text-xs font-semibold uppercase tracking-[0.12em] text-gold-dark">
                        Fotos exclusivas da variação
                      </p>
                      <p class="text-[11px] text-muted-foreground">
                        Exibidas primeiro quando o cliente escolhe esta opção; as fotos gerais continuam aparecendo em seguida.
                      </p>
                    </div>

                    <Button type="button" variant="outline" size="sm" class="h-8 rounded-xl border-gold-light/60 bg-background text-foreground hover:bg-surface hover:text-gold-dark text-xs font-semibold cursor-pointer" @click="triggerVariantFilePicker( variant.id )">
                      <ImagePlus class="size-3.5 text-gold-dark" aria-hidden="true" />
                      <span>Adicionar fotos</span>
                    </Button>
                  </div>

                  <ProductGalleryGrid cover-badge-label="Principal" set-as-cover-label="Definir como principal" empty-title="Arraste fotos exclusivas ou clique para selecionar" empty-description="Ao subir uma foto exclusiva, ela passa a ser a principal desta variação. As fotos gerais continuam aparecendo depois." drop-overlay-label="Solte aqui para definir como foto principal desta variação" helper-text="Arraste para reordenar • A 1ª foto é a principal desta variação • Fotos gerais aparecem em seguida." :images="getExclusiveImages( variant.id )" :product-name="getVariantDisplayName( productName, variant )" :target-variant-id="variant.id" :prepend-new-uploads="true" :compact="true" :grid-aria-label="`Fotos exclusivas da variação ${ variant.optionSummary }`" :ref="( el ) => setVariantGalleryRef( variant.id, el )" @update:images="updateVariantExclusiveImages( variant.id, $event )" />
                </div>
              </div>
            </li>
          </ul>
        </div>

        <div class="rounded-xl border border-dashed border-gold-light/55 bg-background/70 px-5 py-6 text-center space-y-1.5" v-else>
          <p class="text-sm font-semibold text-foreground">
            Adicione ao menos 1 atributo e suas opções acima para gerar as variações
          </p>

          <p class="text-xs text-muted-foreground">
            Exemplo: adicione <strong>Tamanho</strong> (20 cm, 30 cm) ou <strong>Acabamento</strong> (Pintura Clássica, Ouro Envelhecido).
          </p>
        </div>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { Check, ChevronDown, CircleDollarSign, Image as ImageIcon, ImagePlus, Layers, Plus, RotateCcw, Tag, Trash2, X } from '@lucide/vue';
  import { Badge } from '@sagrada-familia/ui/badge';
  import { Button } from '@sagrada-familia/ui/button';
  import { Card, CardContent, CardHeader, CardTitle } from '@sagrada-familia/ui/card';
  import { Input } from '@sagrada-familia/ui/input';
  import { Label } from '@sagrada-familia/ui/label';
  import CurrencyCentsInput from '@/components/common/CurrencyCentsInput.vue';
  import ProductGalleryGrid from '@/components/products/editor/ProductGalleryGrid.vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';
  import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
  import { Switch } from '@/components/ui/switch';
  import { useCatalogStore } from '@/composables/useCatalogStore';
  import { filterAvailableAttributeValues, filterCatalogAttributes, findExactAttributeValue, findExactCatalogAttribute, resolveAssignedAttributes, type CatalogAttribute } from '@/data/catalog-taxonomy';
  import { formatCurrencyCents, getDiscountPercentageCents, getPixPriceCents, getStockStatusMeta, getVariantDisplayName, getVariantGalleryImages, type ProductAttributeAssignment, type ProductImageItem, type ProductVariant } from '@/data/products';

  const props = defineProps<{
    hasVariants: boolean;
    productName: string;
    priceCents: number | null;
    compareAtPriceCents: number | null;
    sku: string;
    isSkuManual: boolean;
    stock: number | null;
    trackStock: boolean;
    priceRange: { minCents: number; maxCents: number; hasRange: boolean };
    effectiveStock: number | null;
    variantAttributes: ProductAttributeAssignment[];
    filterAttributeIds: string[];
    variants: ProductVariant[];
    images: ProductImageItem[];
    errors: Record<string, string>;
  }>();

  const emit = defineEmits<{
    'update:hasVariants': [ value: boolean ];
    'update:priceCents': [ value: number | null ];
    'update:compareAtPriceCents': [ value: number | null ];
    'update:skuManual': [ value: string ];
    regenerateSku: [];
    'update:stock': [ value: number | null ];
    'update:trackStock': [ value: boolean ];
    'update:variantAttributes': [ value: ProductAttributeAssignment[] ];
    'update:variants': [ value: ProductVariant[] ];
    'update:images': [ value: ProductImageItem[] ];
    moveAttributeFromFilter: [ attributeId: string ];
    syncMatrix: [];
    applyPriceAll: [ priceCents: number ];
    applyStockAll: [ stock: number ];
    setAllActive: [ active: boolean ];
  }>();

  const { attributes, getAttributeById, createAttribute, addAttributeValue } = useCatalogStore();

  // Simple Product Computeds & Handlers
  const discountPercent = computed( () => {
    if ( props.priceCents === null || props.priceCents <= 0 || props.compareAtPriceCents === null ) {
      return null;
    }

    return getDiscountPercentageCents( props.priceCents, props.compareAtPriceCents );
  } );

  const isCompareAtInvalid = computed( () => {
    if ( props.compareAtPriceCents === null ) {
      return false;
    }

    return props.priceCents !== null && props.priceCents > 0 && props.compareAtPriceCents <= props.priceCents;
  } );

  const simpleStockMeta = computed( () => getStockStatusMeta( props.stock ) );

  const handleSimpleStockInput = ( value: string ) => {
    if ( value.trim().length === 0 ) {
      emit( 'update:stock', null );
      return;
    }

    const parsed = Number( value );
    emit( 'update:stock', Number.isFinite( parsed ) ? Math.max( 0, Math.round( parsed ) ) : 0 );
  };

  // Variants Builder State & Handlers
  const attrAnchorRef = ref<HTMLElement | null>( null );
  const valueAnchorRef = ref<HTMLElement | null>( null );
  const attrQuery = ref<string>( '' );
  const isAttrDropdownOpen = ref<boolean>( false );
  const isValueDropdownOpen = ref<boolean>( false );
  const valueQuery = ref<string>( '' );
  const bulkPricePopoverOpen = ref<boolean>( false );
  const bulkPriceInput = ref<number | null>( null );
  const bulkStockPopoverOpen = ref<boolean>( false );
  const bulkStockInput = ref<string>( '10' );
  const expandedVariantIds = ref<string[]>( [] );

  interface VariantGalleryHandle {
    triggerFilePicker: () => void;
  }

  const variantGalleryRefs = new Map<string, VariantGalleryHandle>();

  const setVariantGalleryRef = ( variantId: string, el: unknown ) => {
    if ( el && typeof el === 'object' && 'triggerFilePicker' in el && typeof ( el as VariantGalleryHandle ).triggerFilePicker === 'function' ) {
      variantGalleryRefs.set( variantId, el as VariantGalleryHandle );
    } else {
      variantGalleryRefs.delete( variantId );
    }
  };

  const totalStockMeta = computed( () => getStockStatusMeta( props.effectiveStock ) );

  const isAssignedVariantAttr = ( attributeId: string ): boolean => {
    return props.variantAttributes.some( ( item ) => item.attributeId === attributeId );
  };

  const isFilterAttribute = ( attributeId: string ): boolean => {
    return props.filterAttributeIds.includes( attributeId );
  };

  const filteredCatalogAttributes = computed<CatalogAttribute[]>( () => {
    return filterCatalogAttributes( attributes.value, attrQuery.value );
  } );

  const exactExistingAttr = computed<CatalogAttribute | undefined>( () => {
    return findExactCatalogAttribute( attributes.value, attrQuery.value );
  } );

  const canCreateInlineAttribute = computed<boolean>( () => {
    return attrQuery.value.trim().length > 0 && !exactExistingAttr.value;
  } );

  const assignedEntry = computed( () => {
    return resolveAssignedAttributes( props.variantAttributes, getAttributeById )[ 0 ] ?? null;
  } );

  const activeVariantCount = computed<number>( () => {
    return props.variants.filter( ( variant ) => variant.isActive ).length;
  } );

  const openAttributeDropdown = () => {
    isValueDropdownOpen.value = false;
    isAttrDropdownOpen.value = true;
  };

  const handleAttrQueryInput = ( value: string ) => {
    attrQuery.value = value;
    openAttributeDropdown();
  };

  const openValueDropdown = () => {
    isAttrDropdownOpen.value = false;
    isValueDropdownOpen.value = true;
  };

  const handleValueQueryInput = ( value: string ) => {
    valueQuery.value = value;
    openValueDropdown();
  };

  const handleValuePopoverOpenChange = ( nextOpen: boolean ) => {
    isValueDropdownOpen.value = nextOpen;
    if ( nextOpen ) {
      isAttrDropdownOpen.value = false;
    }
  };

  const selectOrMoveVariantAttribute = ( attributeId: string ) => {
    if ( isFilterAttribute( attributeId ) ) {
      emit( 'moveAttributeFromFilter', attributeId );
      attrQuery.value = '';
      isAttrDropdownOpen.value = false;
      isValueDropdownOpen.value = false;
      return;
    }

    if ( isAssignedVariantAttr( attributeId ) ) {
      emit( 'update:variantAttributes', props.variantAttributes.filter( ( item ) => item.attributeId !== attributeId ) );
      emit( 'syncMatrix' );
      return;
    }

    emit( 'update:variantAttributes', [ { attributeId, valueIds: [] } ] );
    attrQuery.value = '';
    valueQuery.value = '';
    isAttrDropdownOpen.value = false;
    isValueDropdownOpen.value = false;
  };

  const removeVariantAttribute = ( attributeId: string ) => {
    emit( 'update:variantAttributes', props.variantAttributes.filter( ( item ) => item.attributeId !== attributeId ) );
    emit( 'syncMatrix' );
    valueQuery.value = '';
    isValueDropdownOpen.value = false;
  };

  const handleCreateInlineAttribute = () => {
    const trimmed = attrQuery.value.trim();
    if ( !trimmed ) {
      return;
    }

    const created = createAttribute( trimmed );
    selectOrMoveVariantAttribute( created.id );
  };

  const handleAttrEnter = () => {
    if ( canCreateInlineAttribute.value ) {
      handleCreateInlineAttribute();
      return;
    }

    if ( exactExistingAttr.value ) {
      selectOrMoveVariantAttribute( exactExistingAttr.value.id );
    }
  };

  const canCreateInlineValue = ( attribute: CatalogAttribute ): boolean => {
    return valueQuery.value.trim().length > 0 && !findExactAttributeValue( attribute, valueQuery.value );
  };

  const addOptionValue = ( attributeId: string, valueId: string ) => {
    const nextAssignments = props.variantAttributes.map( ( item ) => {
      if ( item.attributeId !== attributeId || item.valueIds.includes( valueId ) ) {
        return item;
      }

      return {
        ...item,
        valueIds: [ ...item.valueIds, valueId ]
      };
    } );

    emit( 'update:variantAttributes', nextAssignments );
    emit( 'syncMatrix' );
    valueQuery.value = '';
  };

  const removeOptionValue = ( attributeId: string, valueId: string ) => {
    const nextAssignments = props.variantAttributes.map( ( item ) => (
      item.attributeId === attributeId
        ? { ...item, valueIds: item.valueIds.filter( ( id ) => id !== valueId ) }
        : item
    ) );

    emit( 'update:variantAttributes', nextAssignments );
    emit( 'syncMatrix' );
  };

  const handleCreateInlineOption = ( attributeId: string ) => {
    const raw = valueQuery.value.trim();
    if ( !raw ) {
      return;
    }

    const createdValue = addAttributeValue( attributeId, raw );
    if ( createdValue ) {
      addOptionValue( attributeId, createdValue.id );
    }
  };

  const handleValueEnter = ( attribute: CatalogAttribute ) => {
    if ( canCreateInlineValue( attribute ) ) {
      handleCreateInlineOption( attribute.id );
      return;
    }

    const existing = findExactAttributeValue( attribute, valueQuery.value );
    if ( existing ) {
      addOptionValue( attribute.id, existing.id );
    }
  };

  const applyBulkPrice = () => {
    if ( bulkPriceInput.value !== null && bulkPriceInput.value > 0 ) {
      emit( 'applyPriceAll', bulkPriceInput.value );
      bulkPricePopoverOpen.value = false;
    }
  };

  const applyBulkStock = () => {
    const parsed = Number( bulkStockInput.value );
    if ( Number.isFinite( parsed ) && parsed >= 0 ) {
      emit( 'applyStockAll', Math.round( parsed ) );
      bulkStockPopoverOpen.value = false;
    }
  };

  const isVariantExpanded = ( variantId: string ): boolean => {
    return expandedVariantIds.value.includes( variantId );
  };

  const toggleVariantExpanded = ( variantId: string ) => {
    if ( isVariantExpanded( variantId ) ) {
      expandedVariantIds.value = expandedVariantIds.value.filter( ( id ) => id !== variantId );
    } else {
      expandedVariantIds.value = [ ...expandedVariantIds.value, variantId ];
    }
  };

  const getInheritedName = ( variant: ProductVariant ): string => {
    const base = props.productName.trim() || 'Produto sem nome';
    return variant.optionSummary ? `${ base } - ${ variant.optionSummary }` : base;
  };

  const isVariantCompareAtInvalid = ( variant: ProductVariant ): boolean => {
    const compareAt = variant.compareAtPriceCentsOverride;
    const price = variant.priceCentsOverride;
    if ( compareAt == null || price === null || price <= 0 ) {
      return false;
    }

    return compareAt <= price;
  };

  const getExclusiveImages = ( variantId: string ): ProductImageItem[] => {
    return props.images.filter( ( img ) => img.variantId === variantId );
  };

  const getVariantPrimaryImageUrl = ( variantId: string ): string => {
    return getVariantGalleryImages( props.images, variantId )[ 0 ]?.url ?? '';
  };

  const getVariantExclusiveCount = ( variantId: string ): number => {
    return getExclusiveImages( variantId ).length;
  };

  const updateVariantName = ( variant: ProductVariant, nextName: string ) => {
    const inherited = getInheritedName( variant );
    const nextOverride = !nextName.trim() || nextName.trim() === inherited ? null : nextName;

    emit(
      'update:variants',
      props.variants.map( ( item ) => (
        item.id === variant.id ? { ...item, nameOverride: nextOverride } : item
      ) )
    );
  };

  const updateVariantSku = ( variantId: string, nextSku: string ) => {
    emit(
      'update:variants',
      props.variants.map( ( variant ) => (
        variant.id === variantId
          ? { ...variant, sku: nextSku.toUpperCase() }
          : variant
      ) )
    );
  };

  const updateVariantPrice = ( variantId: string, nextCents: number | null ) => {
    emit(
      'update:variants',
      props.variants.map( ( variant ) => (
        variant.id === variantId ? { ...variant, priceCentsOverride: nextCents } : variant
      ) )
    );
  };

  const updateVariantCompareAtPrice = ( variantId: string, nextCents: number | null ) => {
    emit(
      'update:variants',
      props.variants.map( ( variant ) => (
        variant.id === variantId ? { ...variant, compareAtPriceCentsOverride: nextCents } : variant
      ) )
    );
  };

  const updateVariantStock = ( variantId: string, rawStock: string ) => {
    const parsed = Number( rawStock );
    const safeStock = Number.isFinite( parsed ) ? Math.max( 0, Math.round( parsed ) ) : 0;

    emit(
      'update:variants',
      props.variants.map( ( variant ) => (
        variant.id === variantId ? { ...variant, stock: safeStock } : variant
      ) )
    );
  };

  const updateVariantActive = ( variantId: string, nextActive: boolean ) => {
    emit(
      'update:variants',
      props.variants.map( ( variant ) => (
        variant.id === variantId ? { ...variant, isActive: nextActive } : variant
      ) )
    );
  };

  // Variant Exclusive Images Delegates
  const triggerVariantFilePicker = ( variantId: string ) => {
    variantGalleryRefs.get( variantId )?.triggerFilePicker();
  };

  const updateVariantExclusiveImages = ( variantId: string, nextExclusive: ProductImageItem[] ) => {
    const otherImages = props.images.filter( ( img ) => img.variantId !== variantId );
    emit( 'update:images', [ ...otherImages, ...nextExclusive ] );
  };

  const handleAttrInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && attrAnchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };

  const handleValueInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && valueAnchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };
</script>

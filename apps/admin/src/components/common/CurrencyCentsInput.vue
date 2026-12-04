<template>
  <InputGroup :class="[ size === 'sm' ? 'h-9' : 'h-10', invalid ? 'border-destructive focus-within:ring-destructive/30' : '' ]">
    <InputGroupAddon align="inline-start">
      <InputGroupText>R$</InputGroupText>
    </InputGroupAddon>

    <InputGroupInput type="text" inputmode="decimal" class="tabular-nums" :id="id" :placeholder="placeholder" :disabled="disabled" :aria-label="ariaLabel" :model-value="displayValue" @update:model-value="handleInput" @focus="handleFocus" @blur="handleBlur" />

    <InputGroupAddon align="inline-end" v-if="clearable && hasValue && !disabled">
      <InputGroupButton aria-label="Limpar valor" @click="handleClear">
        <X class="size-3.5" aria-hidden="true" />
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import { X } from '@lucide/vue';
  import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from '@/components/ui/input-group';

  withDefaults( defineProps<{
    id?: string;
    placeholder?: string;
    disabled?: boolean;
    clearable?: boolean;
    invalid?: boolean;
    size?: 'default' | 'sm';
    ariaLabel?: string;
  }>(), {
    placeholder: '0,00',
    disabled: false,
    clearable: false,
    invalid: false,
    size: 'default'
  } );

  const modelValue = defineModel<number | null>( { default: null } );

  const decimalFormatter = new Intl.NumberFormat( 'pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  } );

  const formatCentsToText = ( cents: number | null | undefined ): string => {
    if ( cents === null || cents === undefined || !Number.isFinite( cents ) ) {
      return '';
    }

    return decimalFormatter.format( cents / 100 );
  };

  const parseTextToCents = ( raw: string ): number | null => {
    const cleaned = raw.replace( /[^\d,.]/g, '' ).trim();
    if ( !cleaned ) {
      return null;
    }

    let normalized = cleaned;
    if ( normalized.includes( ',' ) ) {
      normalized = normalized.replace( /\./g, '' ).replace( ',', '.' );
    } else {
      const dotParts = normalized.split( '.' );
      if ( dotParts.length > 2 ) {
        const decimalPart = dotParts.pop() ?? '';
        normalized = `${ dotParts.join( '' ) }.${ decimalPart }`;
      }
    }

    const parsed = Number( normalized );
    if ( !Number.isFinite( parsed ) || parsed < 0 ) {
      return null;
    }

    return Math.round( parsed * 100 );
  };

  const isFocused = ref<boolean>( false );
  const displayValue = ref<string>( formatCentsToText( modelValue.value ) );

  const hasValue = computed( () => modelValue.value !== null && modelValue.value !== undefined );

  watch( modelValue, ( nextCents ) => {
    if ( !isFocused.value ) {
      displayValue.value = formatCentsToText( nextCents );
    }
  }, { immediate: true } );

  const handleFocus = () => {
    isFocused.value = true;
  };

  const handleInput = ( value: string ) => {
    displayValue.value = value;
    modelValue.value = parseTextToCents( value );
  };

  const handleBlur = () => {
    isFocused.value = false;
    displayValue.value = formatCentsToText( modelValue.value );
  };

  const handleClear = () => {
    displayValue.value = '';
    modelValue.value = null;
  };
</script>

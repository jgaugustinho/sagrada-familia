<template>
  <div class="rounded-xl border border-gold-light/50 bg-background shadow-warm-sm overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:border-primary transition-shadow">
    <!-- Formatting Toolbar -->
    <div role="toolbar" class="flex flex-wrap items-center gap-1 border-b border-gold-light/25 bg-surface/55 px-2.5 py-2" :aria-label="toolbarAriaLabel">
      <TooltipProvider :delay-duration="250">
        <!-- Headings & Inline Formatting -->
        <Tooltip v-for="action in headingAndInlineActions" :key="action.key">
          <TooltipTrigger :as-child="true">
            <button type="button" class="inline-flex items-center justify-center size-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="action.label" :aria-pressed="action.isActive()" :class="action.isActive() ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-foreground/80 hover:bg-surface hover:text-gold-dark'" @click="action.run()">
              <component class="size-4" aria-hidden="true" :is="action.icon" />
            </button>
          </TooltipTrigger>

          <TooltipContent side="top">
            {{ action.label }}
          </TooltipContent>
        </Tooltip>

        <span class="mx-1 h-5 w-px bg-gold-light/35" aria-hidden="true" />

        <!-- Text Alignment -->
        <Tooltip v-for="action in alignmentActions" :key="action.key">
          <TooltipTrigger :as-child="true">
            <button type="button" class="inline-flex items-center justify-center size-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="action.label" :aria-pressed="action.isActive()" :class="action.isActive() ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-foreground/80 hover:bg-surface hover:text-gold-dark'" @click="action.run()">
              <component class="size-4" aria-hidden="true" :is="action.icon" />
            </button>
          </TooltipTrigger>

          <TooltipContent side="top">
            {{ action.label }}
          </TooltipContent>
        </Tooltip>

        <span class="mx-1 h-5 w-px bg-gold-light/35" aria-hidden="true" />

        <!-- Lists, Blockquote & Horizontal Rule -->
        <Tooltip v-for="action in listAndBlockActions" :key="action.key">
          <TooltipTrigger :as-child="true">
            <button type="button" class="inline-flex items-center justify-center size-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-label="action.label" :aria-pressed="action.isActive()" :class="action.isActive() ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-foreground/80 hover:bg-surface hover:text-gold-dark'" @click="action.run()">
              <component class="size-4" aria-hidden="true" :is="action.icon" />
            </button>
          </TooltipTrigger>

          <TooltipContent side="top">
            {{ action.label }}
          </TooltipContent>
        </Tooltip>

        <!-- Link Popover -->
        <Popover :open="isLinkPopoverOpen" @update:open="handleLinkPopoverOpenChange">
          <PopoverAnchor :as-child="true">
            <span class="inline-flex" ref="linkAnchorRef">
              <Tooltip>
                <TooltipTrigger :as-child="true">
                  <button type="button" aria-label="Inserir ou editar link" class="inline-flex items-center justify-center size-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :aria-pressed="Boolean( editor?.isActive( 'link' ) )" :class="editor?.isActive( 'link' ) ? 'bg-primary text-primary-foreground shadow-warm-sm' : 'text-foreground/80 hover:bg-surface hover:text-gold-dark'" @mousedown.prevent @click="toggleLinkPopover">
                    <Link2 class="size-4" aria-hidden="true" />
                  </button>
                </TooltipTrigger>

                <TooltipContent side="top">
                  Inserir link
                </TooltipContent>
              </Tooltip>
            </span>
          </PopoverAnchor>

          <PopoverContent align="start" class="w-80 p-3 space-y-2.5" @interact-outside="handleLinkInteractOutside">
            <p class="text-xs font-semibold text-foreground">
              {{ hasSelectedText ? 'Adicionar link no texto selecionado' : 'Inserir novo link no texto' }}
            </p>

            <Input type="text" placeholder="Texto do link (opcional)" class="h-8 rounded-lg border-gold-light/50 text-xs" aria-label="Texto visível do link" v-if="!hasSelectedText" v-model="linkTextInput" @keydown.enter.prevent="applyLink" />

            <div class="flex items-center gap-2">
              <Input type="url" placeholder="https://..." class="h-8 rounded-lg border-gold-light/50 text-xs" aria-label="Endereço do link" v-model="linkUrlInput" @keydown.enter.prevent="applyLink" />

              <Button type="button" size="sm" class="h-8 rounded-lg bg-primary text-primary-foreground hover:bg-gold-dark text-xs font-semibold cursor-pointer shrink-0" @click="applyLink">
                Aplicar
              </Button>
            </div>

            <button type="button" class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-destructive hover:underline cursor-pointer" v-if="editor?.isActive( 'link' )" @click="removeLink">
              <Unlink class="size-3" aria-hidden="true" />
              <span>Remover link existente</span>
            </button>
          </PopoverContent>
        </Popover>

        <span class="mx-1 h-5 w-px bg-gold-light/35" aria-hidden="true" />

        <Tooltip>
          <TooltipTrigger :as-child="true">
            <button type="button" aria-label="Limpar formatação" class="inline-flex items-center justify-center size-8 rounded-lg text-foreground/80 hover:bg-surface hover:text-gold-dark transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="clearFormatting">
              <RemoveFormatting class="size-4" aria-hidden="true" />
            </button>
          </TooltipTrigger>

          <TooltipContent side="top">
            Limpar formatação
          </TooltipContent>
        </Tooltip>

        <div class="ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger :as-child="true">
              <button type="button" aria-label="Desfazer" class="inline-flex items-center justify-center size-8 rounded-lg text-foreground/80 hover:bg-surface hover:text-gold-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :disabled="!editor?.can().undo()" @click="editor?.chain().focus().undo().run()">
                <Undo2 class="size-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>

            <TooltipContent side="top">
              Desfazer
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger :as-child="true">
              <button type="button" aria-label="Refazer" class="inline-flex items-center justify-center size-8 rounded-lg text-foreground/80 hover:bg-surface hover:text-gold-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" :disabled="!editor?.can().redo()" @click="editor?.chain().focus().redo().run()">
                <Redo2 class="size-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>

            <TooltipContent side="top">
              Refazer
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </div>

    <!-- TipTap Editable Surface -->
    <EditorContent :editor="editor" />
  </div>
</template>

<script setup lang="ts">
  import type { Component } from 'vue';
  import { onBeforeUnmount, ref, watch } from 'vue';
  import { AlignCenter, AlignLeft, AlignRight, Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, RemoveFormatting, Underline, Undo2, Unlink } from '@lucide/vue';
  import Placeholder from '@tiptap/extension-placeholder';
  import TextAlign from '@tiptap/extension-text-align';
  import StarterKit from '@tiptap/starter-kit';
  import { EditorContent, useEditor } from '@tiptap/vue-3';
  import { Button } from '@sagrada-familia/ui/button';
  import { Input } from '@sagrada-familia/ui/input';
  import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
  import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

  const props = withDefaults( defineProps<{
    modelValue: string;
    placeholder?: string;
    toolbarAriaLabel?: string;
  }>(), {
    placeholder: 'Escreva o conteúdo aqui...',
    toolbarAriaLabel: 'Formatação do texto'
  } );

  const emit = defineEmits<{
    'update:modelValue': [ value: string ];
  }>();

  const linkAnchorRef = ref<HTMLElement | null>( null );
  const isLinkPopoverOpen = ref<boolean>( false );
  const hasSelectedText = ref<boolean>( false );
  const linkUrlInput = ref<string>( '' );
  const linkTextInput = ref<string>( '' );

  const editor = useEditor( {
    content: props.modelValue,
    extensions: [
      StarterKit.configure( {
        heading: {
          levels: [ 2, 3 ]
        },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: 'noopener noreferrer',
            target: '_blank'
          }
        }
      } ),
      TextAlign.configure( {
        types: [ 'heading', 'paragraph' ]
      } ),
      Placeholder.configure( {
        placeholder: props.placeholder
      } )
    ],
    editorProps: {
      attributes: {
        class: 'min-h-[190px] px-4 py-3.5 text-sm leading-relaxed text-foreground focus:outline-none'
      }
    },
    onUpdate: ( { editor: currentEditor } ) => {
      const html = currentEditor.isEmpty ? '' : currentEditor.getHTML();
      emit( 'update:modelValue', html );
    }
  } );

  watch( () => props.modelValue, ( nextValue ) => {
    const instance = editor.value;
    if ( !instance ) {
      return;
    }

    const currentHtml = instance.isEmpty ? '' : instance.getHTML();
    if ( nextValue !== currentHtml ) {
      instance.commands.setContent( nextValue || '', { emitUpdate: false } );
    }
  } );

  onBeforeUnmount( () => {
    editor.value?.destroy();
  } );

  interface ToolbarAction {
    key: string;
    label: string;
    icon: Component;
    isActive: () => boolean;
    run: () => void;
  }

  const headingAndInlineActions: ToolbarAction[] = [
    {
      key: 'h2',
      label: 'Subtítulo (H2)',
      icon: Heading2,
      isActive: () => Boolean( editor.value?.isActive( 'heading', { level: 2 } ) ),
      run: () => editor.value?.chain().focus().toggleHeading( { level: 2 } ).run()
    },
    {
      key: 'h3',
      label: 'Subtítulo menor (H3)',
      icon: Heading3,
      isActive: () => Boolean( editor.value?.isActive( 'heading', { level: 3 } ) ),
      run: () => editor.value?.chain().focus().toggleHeading( { level: 3 } ).run()
    },
    {
      key: 'bold',
      label: 'Negrito',
      icon: Bold,
      isActive: () => Boolean( editor.value?.isActive( 'bold' ) ),
      run: () => editor.value?.chain().focus().toggleBold().run()
    },
    {
      key: 'italic',
      label: 'Itálico',
      icon: Italic,
      isActive: () => Boolean( editor.value?.isActive( 'italic' ) ),
      run: () => editor.value?.chain().focus().toggleItalic().run()
    },
    {
      key: 'underline',
      label: 'Sublinhado',
      icon: Underline,
      isActive: () => Boolean( editor.value?.isActive( 'underline' ) ),
      run: () => editor.value?.chain().focus().toggleUnderline().run()
    }
  ];

  const alignmentActions: ToolbarAction[] = [
    {
      key: 'align-left',
      label: 'Alinhar à esquerda',
      icon: AlignLeft,
      isActive: () => Boolean( editor.value?.isActive( { textAlign: 'left' } ) ),
      run: () => editor.value?.chain().focus().setTextAlign( 'left' ).run()
    },
    {
      key: 'align-center',
      label: 'Centralizar texto',
      icon: AlignCenter,
      isActive: () => Boolean( editor.value?.isActive( { textAlign: 'center' } ) ),
      run: () => editor.value?.chain().focus().setTextAlign( 'center' ).run()
    },
    {
      key: 'align-right',
      label: 'Alinhar à direita',
      icon: AlignRight,
      isActive: () => Boolean( editor.value?.isActive( { textAlign: 'right' } ) ),
      run: () => editor.value?.chain().focus().setTextAlign( 'right' ).run()
    }
  ];

  const listAndBlockActions: ToolbarAction[] = [
    {
      key: 'bulletList',
      label: 'Lista com marcadores',
      icon: List,
      isActive: () => Boolean( editor.value?.isActive( 'bulletList' ) ),
      run: () => editor.value?.chain().focus().toggleBulletList().run()
    },
    {
      key: 'orderedList',
      label: 'Lista numerada',
      icon: ListOrdered,
      isActive: () => Boolean( editor.value?.isActive( 'orderedList' ) ),
      run: () => editor.value?.chain().focus().toggleOrderedList().run()
    },
    {
      key: 'blockquote',
      label: 'Citação / Versículo',
      icon: Quote,
      isActive: () => Boolean( editor.value?.isActive( 'blockquote' ) ),
      run: () => editor.value?.chain().focus().toggleBlockquote().run()
    },
    {
      key: 'horizontalRule',
      label: 'Linha divisória',
      icon: Minus,
      isActive: () => false,
      run: () => editor.value?.chain().focus().setHorizontalRule().run()
    }
  ];

  const handleLinkPopoverOpenChange = ( nextOpen: boolean ) => {
    isLinkPopoverOpen.value = nextOpen;
    if ( nextOpen ) {
      const currentHref = editor.value?.getAttributes( 'link' ).href;
      const selection = editor.value?.state.selection;
      hasSelectedText.value = Boolean( selection && !selection.empty ) || Boolean( editor.value?.isActive( 'link' ) );
      linkUrlInput.value = typeof currentHref === 'string' ? currentHref : '';
      linkTextInput.value = '';
    }
  };

  const toggleLinkPopover = () => {
    handleLinkPopoverOpenChange( !isLinkPopoverOpen.value );
  };

  const handleLinkInteractOutside = ( event: Event ) => {
    const target = event.target as Node | null;
    if ( target && linkAnchorRef.value?.contains( target ) ) {
      event.preventDefault();
    }
  };

  const applyLink = () => {
    const raw = linkUrlInput.value.trim();
    if ( !raw ) {
      editor.value?.chain().focus().extendMarkRange( 'link' ).unsetLink().run();
      isLinkPopoverOpen.value = false;
      return;
    }

    const normalizedUrl = /^(https?:\/\/|\/|mailto:|tel:)/i.test( raw ) ? raw : `https://${ raw }`;
    if ( hasSelectedText.value ) {
      editor.value?.chain().focus().extendMarkRange( 'link' ).setLink( { href: normalizedUrl } ).run();
    } else {
      const visibleText = linkTextInput.value.trim() || raw;
      editor.value?.chain().focus().insertContent( [
        {
          type: 'text',
          text: visibleText,
          marks: [
            {
              type: 'link',
              attrs: {
                href: normalizedUrl
              }
            }
          ]
        },
        {
          type: 'text',
          text: ' '
        }
      ] ).run();
    }

    linkTextInput.value = '';
    isLinkPopoverOpen.value = false;
  };

  const removeLink = () => {
    editor.value?.chain().focus().extendMarkRange( 'link' ).unsetLink().run();
    linkUrlInput.value = '';
    isLinkPopoverOpen.value = false;
  };

  const clearFormatting = () => {
    editor.value?.chain().focus().unsetAllMarks().clearNodes().unsetTextAlign().run();
  };
</script>

<style scoped>
  :deep(.tiptap p) {
    margin-bottom: 0.65rem;
  }

  :deep(.tiptap p:last-child) {
    margin-bottom: 0;
  }

  :deep(.tiptap h2) {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 1.4rem;
    font-weight: 600;
    line-height: 1.25;
    margin-top: 0.85rem;
    margin-bottom: 0.4rem;
    color: hsl(var(--foreground));
  }

  :deep(.tiptap h3) {
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-size: 1.18rem;
    font-weight: 600;
    line-height: 1.3;
    margin-top: 0.75rem;
    margin-bottom: 0.35rem;
    color: hsl(var(--gold-dark));
  }

  :deep(.tiptap ul) {
    list-style-type: disc;
    padding-left: 1.35rem;
    margin-bottom: 0.65rem;
  }

  :deep(.tiptap ol) {
    list-style-type: decimal;
    padding-left: 1.35rem;
    margin-bottom: 0.65rem;
  }

  :deep(.tiptap li) {
    margin-bottom: 0.2rem;
  }

  :deep(.tiptap blockquote) {
    border-left: 3px solid hsl(var(--primary));
    background-color: hsl(var(--surface) / 0.55);
    border-radius: 0 0.5rem 0.5rem 0;
    font-family: 'Cormorant Garamond', Georgia, serif;
    font-style: italic;
    font-size: 1.05rem;
    padding: 0.5rem 0.9rem;
    margin: 0.75rem 0;
    color: hsl(var(--foreground));
  }

  :deep(.tiptap hr) {
    border: 0;
    border-top: 1px solid hsl(var(--gold-light) / 0.45);
    margin: 1rem 0;
  }

  :deep(.tiptap a) {
    color: hsl(var(--gold-dark));
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  :deep(.tiptap u) {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  :deep(.tiptap p.is-editor-empty:first-child::before) {
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
    color: hsl(var(--muted-foreground) / 0.65);
  }
</style>

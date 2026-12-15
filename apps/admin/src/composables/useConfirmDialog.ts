import { readonly, ref } from 'vue';

export interface ConfirmDialogItem {
  label: string;
  detail: string;
}

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  items?: ConfirmDialogItem[];
}

interface ConfirmDialogState extends Required<ConfirmDialogOptions> {
  open: boolean;
}

const CLOSED_STATE: ConfirmDialogState = {
  open: false,
  title: '',
  description: '',
  confirmLabel: '',
  cancelLabel: 'Cancelar',
  items: []
};

// Lets async flows await a yes/no answer from a dialog rendered by the view.
export const useConfirmDialog = () => {
  const state = ref<ConfirmDialogState>( CLOSED_STATE );
  let settleDecision: ( ( accepted: boolean ) => void ) | null = null;

  const decide = ( accepted: boolean ) => {
    const settle = settleDecision;
    settleDecision = null;
    state.value = { ...state.value, open: false };
    settle?.( accepted );
  };

  const confirm = ( options: ConfirmDialogOptions ): Promise<boolean> => {
    decide( false );
    return new Promise( ( resolve ) => {
      settleDecision = resolve;
      state.value = { ...CLOSED_STATE, ...options, open: true };
    } );
  };

  return {
    dialog: readonly( state ),
    confirm,
    accept: () => decide( true ),
    cancel: () => decide( false )
  };
};

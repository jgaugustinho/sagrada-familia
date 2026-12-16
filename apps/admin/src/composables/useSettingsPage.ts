import { computed, ref } from 'vue';
import { toast } from 'vue-sonner';
import { AI_MODEL_OPTIONS, type AiModelKey, type AiModelOption, type AiSettingsDto } from '@sagrada-familia/contracts';
import { extractApiErrorInfo } from '@/lib/api';
import { clearAiSettingsApi, getAiSettingsApi, updateAiSettingsApi, verifyAiApiKeyApi } from '@/lib/settings-api';

export function useSettingsPage() {
  const isLoading = ref<boolean>( true );
  const isSaving = ref<boolean>( false );
  const isVerifyingKey = ref<boolean>( false );
  const isRemovingKey = ref<boolean>( false );
  const loadError = ref<string>( '' );
  const savedSettings = ref<AiSettingsDto | null>( null );

  const apiKey = ref<string>( '' );
  const selectedModel = ref<AiModelKey | null>( null );

  const hasSavedApiKey = computed<boolean>( () => {
    return Boolean( savedSettings.value?.apiKey );
  } );

  const hasApiKeyInput = computed<boolean>( () => {
    return apiKey.value.trim().length > 0;
  } );

  const isAiConfigured = computed<boolean>( () => {
    return hasSavedApiKey.value && savedSettings.value?.model !== null;
  } );

  const isDirty = computed<boolean>( () => {
    const savedKey = savedSettings.value?.apiKey ?? '';
    return apiKey.value.trim() !== savedKey || selectedModel.value !== ( savedSettings.value?.model ?? null );
  } );

  const canSave = computed<boolean>( () => {
    return isDirty.value && hasApiKeyInput.value;
  } );

  const selectedModelOption = computed<AiModelOption | null>( () => {
    if ( !selectedModel.value ) {
      return null;
    }

    return AI_MODEL_OPTIONS.find( ( option ) => option.key === selectedModel.value ) ?? null;
  } );

  const applySavedState = ( data: AiSettingsDto ) => {
    savedSettings.value = data;
    apiKey.value = data.apiKey ?? '';
    selectedModel.value = data.model;
  };

  const loadSettings = async (): Promise<boolean> => {
    isLoading.value = true;
    loadError.value = '';

    try {
      const data = await getAiSettingsApi();
      applySavedState( data );
      return true;
    } catch ( error ) {
      loadError.value = extractApiErrorInfo( error, 'Não foi possível carregar as configurações.' ).message;
      return false;
    } finally {
      isLoading.value = false;
    }
  };

  const setApiKey = ( value: string ) => {
    apiKey.value = value;
  };

  const setSelectedModel = ( model: AiModelKey ) => {
    selectedModel.value = model;
  };

  const resetChanges = () => {
    apiKey.value = savedSettings.value?.apiKey ?? '';
    selectedModel.value = savedSettings.value?.model ?? null;
  };

  const saveSettings = async (): Promise<boolean> => {
    const trimmedKey = apiKey.value.trim();
    if ( !trimmedKey ) {
      toast.error( 'Informe a chave da API OpenAI para salvar.' );
      return false;
    }

    if ( isSaving.value || isRemovingKey.value || !isDirty.value ) {
      return false;
    }

    isSaving.value = true;
    try {
      const updated = await updateAiSettingsApi( {
        apiKey: trimmedKey,
        model: selectedModel.value
      } );
      applySavedState( updated );
      toast.success( 'Configurações de IA salvas' );
      return true;
    } catch ( error ) {
      const { message } = extractApiErrorInfo( error, 'Não foi possível salvar as configurações.' );
      toast.error( 'Erro ao salvar configurações', { description: message } );
      return false;
    } finally {
      isSaving.value = false;
    }
  };

  const verifyApiKey = async (): Promise<void> => {
    const typedKey = apiKey.value.trim();
    if ( isVerifyingKey.value || !typedKey ) {
      return;
    }

    isVerifyingKey.value = true;
    try {
      await verifyAiApiKeyApi( { apiKey: typedKey } );
      toast.success( 'Chave válida', { description: 'A OpenAI aceitou a chave informada.' } );
    } catch ( error ) {
      const { message } = extractApiErrorInfo( error, 'Não foi possível verificar a chave.' );
      toast.error( 'Falha na verificação da chave', { description: message } );
    } finally {
      isVerifyingKey.value = false;
    }
  };

  const removeSavedApiKey = async (): Promise<boolean> => {
    if ( isRemovingKey.value || isSaving.value || !hasSavedApiKey.value ) {
      return false;
    }

    isRemovingKey.value = true;
    try {
      const updated = await clearAiSettingsApi();
      applySavedState( updated );
      toast.success( 'Chave da OpenAI removida' );
      return true;
    } catch ( error ) {
      const { message } = extractApiErrorInfo( error, 'Não foi possível remover a chave.' );
      toast.error( 'Erro ao remover chave', { description: message } );
      return false;
    } finally {
      isRemovingKey.value = false;
    }
  };

  return { isLoading, isSaving, isVerifyingKey, isRemovingKey, loadError, apiKey, selectedModel, hasSavedApiKey, hasApiKeyInput, isAiConfigured, isDirty, canSave, selectedModelOption, loadSettings, setApiKey, setSelectedModel, resetChanges, saveSettings, verifyApiKey, removeSavedApiKey };
}

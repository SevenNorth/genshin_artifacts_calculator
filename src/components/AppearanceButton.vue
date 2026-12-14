<script setup lang="ts">
import { ref } from 'vue'
import { Globe, X } from 'lucide-vue-next'
import UiSelect from './ui/UiSelect.vue'
import { locale, t, type Locale } from '../i18n'
import { useWorkspace } from '../stores/workspace'

// Adapted from AppearanceButton / AppearanceControls in Teyvat.me.
const store = useWorkspace()
const dialog = ref<HTMLDialogElement>()
const saveError = ref('')
const languages = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
] as const
function open() {
  saveError.value = ''
  dialog.value?.showModal()
}
async function changeLocale(value: Locale) {
  store.data.locale = value
  saveError.value = ''
  try {
    await store.persist()
  } catch {
    saveError.value = t('preferenceNotSaved')
  }
}
</script>

<template>
  <button
    type="button"
    class="icon-button appearance-button"
    :aria-label="t('appearance')"
    :title="t('appearance')"
    aria-haspopup="dialog"
    @click="open"
  >
    <Globe :size="20" aria-hidden="true" />
  </button>
  <dialog ref="dialog" class="appearance-dialog" aria-labelledby="appearance-title" closedby="any">
    <header>
      <h1 id="appearance-title">{{ t('appearance') }}</h1>
      <button
        type="button"
        class="icon-button"
        :aria-label="t('close')"
        autofocus
        @click="dialog?.close()"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </header>
    <div class="appearance-dialog-content">
      <div class="appearance-language-row">
        <label for="appearance-language">{{ t('language') }}</label
        ><UiSelect
          id="appearance-language"
          :model-value="locale"
          :options="languages"
          @update:model-value="changeLocale"
        />
      </div>
      <p v-if="saveError" class="banner warning" role="alert">{{ saveError }}</p>
    </div>
  </dialog>
</template>

<style scoped>
.appearance-button {
  flex-shrink: 0;
}
.appearance-dialog {
  inline-size: min(480px, calc(100% - 32px));
  max-block-size: calc(100dvh - 32px);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 0;
  color: var(--ink);
  background: var(--surface);
  overflow: auto;
  overscroll-behavior: contain;
}
.appearance-dialog::backdrop {
  background: #0f172a80;
  overflow: hidden;
  overscroll-behavior: contain;
}
.appearance-dialog header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  border-block-end: 1px solid var(--line);
}
.appearance-dialog h1 {
  font-size: 18px;
  letter-spacing: 0;
}
.appearance-dialog-content {
  padding: 24px;
}
.appearance-language-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.appearance-language-row label {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
}
.appearance-language-row .ui-select {
  inline-size: 176px;
}
.appearance-dialog-content .banner {
  margin-block-start: 16px;
}
</style>

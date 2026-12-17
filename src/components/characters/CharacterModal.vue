<script setup lang="ts">
import { Slider } from '../ui/slider'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import { Popover, PopoverAnchor, PopoverContent } from '../ui/popover'
import type { PointerDownOutsideEvent } from 'reka-ui'
import { computed, nextTick, ref, useId, watch } from 'vue'
import {
  BookOpen,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Crown,
  LockKeyhole,
  X,
} from 'lucide-vue-next'
import { characterImages } from '@gdt/game-data/images'
import {
  attributeAt,
  type CharacterDetail,
  type SetDetail,
  type WeaponDetail,
} from '@gdt/game-data/details'
import { characterDetail, setDetail, weaponDetail as loadWeaponDetail } from '../../data/details'
import { characterGrowth, loadCharacterGrowth } from '../../data/character-growth'
import { hasCharacterStats, hasWeaponStats, weaponBaseStats } from '@gdt/game-data/stats'
import {
  TALENTS,
  artifactCV,
  artifactRV,
  characterArt,
  currentStats,
  elementIcon,
  mainValue,
  maxLevel,
  substatTotals,
  type CharacterView,
  type TalentKey,
} from '../../data/characters'
import { formatSub, gameName, icon, imageUrl, statName, weaponInfo } from '../../data/game'
import { SLOTS } from '../../domain/types'
import { characterWiki } from '../../utils/wiki'
import { locale, t } from '../../i18n'
import GameIcon from '../GameIcon.vue'
import GameText from './GameText.vue'
import { splashLayout } from './splash-layout'
import { useDetailTip } from './use-detail-tip'
import { pieceScores } from './piece-scores'
import { inferArtifactRolls } from '../../data/artifact-rolls'
import { itemBackground, pieceName, shortStat } from '../../data/game'

const props = defineProps<{ character: CharacterView | null; index: number; total: number }>()
const emit = defineEmits<{
  close: []
  step: [delta: number]
  optimize: [character: CharacterView]
}>()
const closeButton = ref<HTMLButtonElement>()
const detailPanel = ref<HTMLElement>()
const c = computed(() => props.character)
const stats = computed(() => (c.value ? currentStats(c.value) : null))
const kit = ref<CharacterDetail>(),
  weaponDetail = ref<WeaponDetail>(),
  setDetails = ref<Record<string, SetDetail>>({})
const loading = ref(false),
  error = ref(''),
  retry = ref(0)
const detailId = useId()
const {
  tip,
  pinned,
  placement,
  bindTip,
  closeTip,
  onOpenChange: onTipOpenChange,
  onEscapeKeyDown: onTipEscapeKeyDown,
  onCloseAutoFocus: onTipCloseAutoFocus,
  onOpenAutoFocus: onTipOpenAutoFocus,
  onInteractOutside: onTipInteractOutside,
} = useDetailTip(detailId)
watch(tip, async () => {
  await nextTick()
  if (detailPanel.value) detailPanel.value.scrollTop = 0
})
const tab = ref<'description' | 'attributes'>('description'),
  previewLevel = ref(1)
function onPreviewLevelChange(values: number[] | undefined) {
  const level = values?.[0]
  if (level !== undefined) previewLevel.value = level
}
const boosts = ref<{ c3: string; c5: string }>({ c3: '', c5: '' })
const imageFailed = ref(false)
const fullFailed = ref(false)
const splash = computed(() => splashLayout(c.value?.key ?? '', !fullFailed.value))
function onSplashError() {
  if (splash.value.src) fullFailed.value = true
  else imageFailed.value = true
}
function onDialogOpenChange(open: boolean) {
  if (!open) {
    closeTip()
    emit('close')
  }
}
function onDialogOpenAutoFocus(event: Event) {
  event.preventDefault()
  closeButton.value?.focus()
}
function onDialogPointerDownOutside(event: PointerDownOutsideEvent) {
  // A press on the backdrop first dismisses the inner detail panel.
  if (tip.value) event.preventDefault()
}
watch([() => props.character?.key, locale, retry], async (_, __, onCleanup) => {
  let cancelled = false
  onCleanup(() => {
    cancelled = true
  })
  closeTip()
  fullFailed.value = false
  imageFailed.value = false
  kit.value = undefined
  weaponDetail.value = undefined
  setDetails.value = {}
  boosts.value = { c3: '', c5: '' }
  if (!c.value) return
  loading.value = true
  error.value = ''
  const character = c.value
  try {
    const [details, weapon, sets] = await Promise.all([
      characterDetail(character.key, locale.value),
      character.weapon ? loadWeaponDetail(character.weapon.key, locale.value) : undefined,
      Promise.all(
        character.sets.map(async (s) => [s.key, await setDetail(s.key, locale.value)] as const),
      ),
      loadCharacterGrowth(),
    ])
    if (cancelled) return
    kit.value = details
    weaponDetail.value = weapon
    setDetails.value = Object.fromEntries(
      sets.filter((entry): entry is readonly [string, SetDetail] => entry[1] !== undefined),
    )
    boosts.value = characterGrowth.value?.boosts.get(character.key) ?? { c3: '', c5: '' }
  } catch {
    if (!cancelled) error.value = t('detailsError')
  } finally {
    if (!cancelled) loading.value = false
  }
})
const images = computed(() => (c.value ? characterImages(c.value.key) : undefined))
const talentImage = (i: number) =>
  imageUrl(images.value?.[(['attack', 'skill', 'burst'] as const)[i]!])
function talentLevel(key: TalentKey) {
  const base = c.value?.talent[key]
  if (base == null) return { base: null, boost: 0, value: null }
  const boost =
    (c.value!.constellation >= 3 && boosts.value.c3 === key ? 3 : 0) +
    (c.value!.constellation >= 5 && boosts.value.c5 === key ? 3 : 0)
  return { base, boost, value: base + boost }
}
watch([tip, boosts], ([shown]) => {
  if (shown?.kind === 'talent') previewLevel.value = talentLevel(TALENTS[shown.index]!).value ?? 1
})
const activeEntry = computed(() => {
  if (!tip.value) return undefined
  if (tip.value.kind === 'talent') return kit.value?.talents[tip.value.index]
  if (tip.value.kind === 'constellation') return kit.value?.constellations[tip.value.index]
  if (tip.value.kind === 'weapon' && weaponDetail.value)
    return {
      name: weaponDetail.value.name,
      description:
        weaponDetail.value.refinements[(c.value?.weapon?.refinement ?? 1) - 1] ??
        weaponDetail.value.refinements[0] ??
        '',
    }
  return undefined
})
const activeAttributes = computed(() =>
  tip.value?.kind === 'talent' ? (kit.value?.attributes[tip.value.index] ?? []) : [],
)
const metrics = ['hp', 'atk', 'def', 'em', 'critRate', 'critDmg', 'er'] as const
const metricKey = {
  hp: 'hp',
  atk: 'atk',
  def: 'def',
  em: 'eleMas',
  critRate: 'critRate_',
  critDmg: 'critDMG_',
  er: 'enerRech_',
}
const displayNumber = (value: number) => Math.round(value).toLocaleString(locale.value)
const formatValue = (value: number, percent: boolean) =>
  percent ? `${value.toFixed(1)}%` : displayNumber(value)
const weaponStats = computed(() =>
  c.value?.weapon && hasWeaponStats(c.value.weapon.key) ? weaponBaseStats(c.value.weapon) : null,
)
const substats = computed(() => (c.value ? substatTotals(c.value) : []))
const pieces = computed(() =>
  SLOTS.map((slot) => {
    const piece = c.value?.artifacts.find((a) => a.slotKey === slot)
    if (!piece) return null
    const rolls = inferArtifactRolls(piece)
    return {
      ...piece,
      name: pieceName(piece),
      lines: piece.substats.map((s, i) => {
        const inferred = rolls[i] ?? []
        return { ...s, rolls: inferred, upgradeCount: inferred.length ? inferred.length - 1 : null }
      }),
      ...pieceScores(piece, artifactCV(piece), artifactRV(piece)),
    }
  }),
)
const activePiece = computed(() =>
  tip.value?.kind === 'piece' ? pieces.value[tip.value.index] : null,
)
const shownSets = computed(() =>
  c.value?.sets.filter((set) => !activePiece.value || set.key === activePiece.value.setKey),
)
const pieceLore = computed(
  () => activePiece.value && setDetails.value[activePiece.value.setKey]?.lore[tip.value!.index],
)
const tipName = computed(
  () =>
    activePiece.value?.name ??
    activeEntry.value?.name ??
    (tip.value?.kind === 'talent'
      ? t(TALENTS[tip.value.index]!)
      : tip.value?.kind === 'constellation'
        ? t('constellation')
        : tip.value?.kind === 'weapon'
          ? t('weaponType')
          : t('sets')),
)
</script>

<template>
  <Dialog :open="!!c" @update:open="onDialogOpenChange">
    <DialogContent
      class="character-dialog"
      overlay-class="character-dialog-overlay"
      :show-close-button="false"
      :aria-describedby="undefined"
      @open-auto-focus="onDialogOpenAutoFocus"
      @pointer-down-outside="onDialogPointerDownOutside"
    >
      <Popover :open="!!tip" :modal="false" @update:open="onTipOpenChange">
        <template v-if="c">
          <header class="character-dialog-header">
            <DialogTitle as="h1">{{ c.name }}</DialogTitle>
            <a
              :href="characterWiki(c.key)"
              target="_blank"
              rel="noopener noreferrer"
              class="character-wiki"
              :title="t('wiki')"
              ><BookOpen :size="17" aria-hidden="true" />Wiki</a
            ><button
              type="button"
              class="icon-button"
              :aria-label="t('optimizeCharacter', { name: c.name })"
              :title="t('optimize')"
              :disabled="!hasCharacterStats(c.key)"
              @click="emit('optimize', c)"
            >
              <Calculator :size="19" aria-hidden="true" /></button
            ><span class="character-dialog-index">{{ index + 1 }} / {{ total }}</span
            ><button
              type="button"
              class="icon-button"
              :disabled="total < 2"
              :aria-label="t('previous')"
              @click="emit('step', -1)"
            >
              <ChevronLeft :size="19" aria-hidden="true" /></button
            ><button
              type="button"
              class="icon-button"
              :disabled="total < 2"
              :aria-label="t('next')"
              @click="emit('step', 1)"
            >
              <ChevronRight :size="19" aria-hidden="true" /></button
            ><button
              type="button"
              class="icon-button"
              :aria-label="t('close')"
              ref="closeButton"
              @click="onDialogOpenChange(false)"
            >
              <X :size="21" aria-hidden="true" />
            </button>
          </header>
          <div class="character-dialog-body">
            <div
              class="character-showcase"
              :data-element="c.element"
              :style="{ '--character-background': `url('${characterArt(c.key, 'namecard')}')` }"
            >
              <section class="character-portrait" :aria-label="t('characters')">
                <div class="character-portrait-heading">
                  <div>
                    <img
                      v-if="elementIcon(c.element)"
                      :src="elementIcon(c.element)"
                      alt=""
                      width="32"
                      height="32"
                    />
                    <h2>{{ c.name }}</h2>
                    <span class="constellation-badge" :class="{ 'is-max': c.constellation === 6 }"
                      >C{{ c.constellation }}</span
                    >
                  </div>
                  <p>
                    Lv. {{ c.level }}/{{ maxLevel(c.ascension)
                    }}<span v-if="c.friendship !== null"
                      >{{ t('friendship') }} <strong>{{ c.friendship }}</strong></span
                    >
                  </p>
                  <span class="character-rarity" :aria-label="`${c.rarity ?? 0} ${t('rarity')}`">{{
                    '★'.repeat(c.rarity ?? 0)
                  }}</span>
                </div>
                <div v-if="characterArt(c.key, 'gacha') && !imageFailed" class="character-art">
                  <img
                    :key="splash.src || c.key"
                    class="character-splash"
                    :style="splash.style"
                    :src="splash.src || characterArt(c.key, 'gacha')"
                    alt=""
                    @error="onSplashError"
                  />
                </div>
                <GameIcon
                  v-else
                  class="character-splash-fallback"
                  kind="character"
                  :item-key="c.key"
                  :rarity="c.rarity ?? undefined"
                />
                <ol class="character-constellations" :aria-label="t('constellation')">
                  <li v-for="i in 6" :key="i">
                    <button
                      type="button"
                      class="character-disc"
                      :class="{ locked: c.constellation < i }"
                      :aria-label="`C${i} ${kit?.constellations[i - 1]?.name ?? ''} ${t(c.constellation >= i ? 'unlocked' : 'locked')}`"
                      v-bind="bindTip('constellation', i - 1)"
                    >
                      <img
                        v-if="imageUrl(images?.constellations[i - 1])"
                        :src="imageUrl(images?.constellations[i - 1])"
                        alt=""
                      /><span v-else>C{{ i }}</span
                      ><LockKeyhole
                        v-if="c.constellation < i"
                        :size="12"
                        class="constellation-lock"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                </ol>
                <div class="character-talent-discs">
                  <button
                    v-for="(key, i) in TALENTS"
                    :key="key"
                    type="button"
                    :aria-label="`${t(key)} ${kit?.talents[i]?.name ?? ''}`"
                    v-bind="bindTip('talent', i)"
                  >
                    <span class="character-disc">
                      <img v-if="talentImage(i)" :src="talentImage(i)" alt="" /><span v-else>{{
                        t(key)
                      }}</span></span
                    ><span class="talent-level-badge" :class="{ crowned: c.talent[key] === 10 }"
                      ><Crown v-if="c.talent[key] === 10" :size="14" aria-hidden="true" />{{
                        talentLevel(key).value ?? '—'
                      }}</span
                    >
                  </button>
                </div>
              </section>
              <section class="character-build-column" :aria-label="t('stats')">
                <button
                  v-if="c.weapon"
                  type="button"
                  class="character-weapon-block showcase-panel"
                  v-bind="bindTip('weapon')"
                >
                  <GameIcon
                    kind="weapon"
                    :item-key="c.weapon.key"
                    :rarity="weaponInfo(c.weapon.key)?.rarity"
                  /><span
                    ><strong>{{ gameName('weapons', c.weapon.key) }}</strong
                    ><span class="weapon-level-line"
                      >Lv. {{ c.weapon.level }}/{{ maxLevel(c.weapon.ascension) }}
                      <b>R{{ c.weapon.refinement }}</b
                      ><span class="character-rarity">{{
                        '★'.repeat(weaponInfo(c.weapon.key)?.rarity ?? 0)
                      }}</span></span
                    ><span v-if="weaponStats" class="weapon-base-stats"
                      ><template v-for="(value, key) in weaponStats" :key="key"
                        ><span v-if="value"
                          >{{ gameName('stats', key === 'baseAtk' ? 'atk' : key) }}
                          <b>{{
                            key.endsWith('_')
                              ? `${(value * 100).toFixed(1)}%`
                              : displayNumber(value)
                          }}</b></span
                        ></template
                      ></span
                    ></span
                  >
                </button>
                <div v-else class="showcase-panel character-no-weapon">{{ t('noWeapon') }}</div>
                <dl v-if="stats" class="showcase-panel character-panel-stats">
                  <div v-for="m in metrics" :key="m">
                    <dt>{{ gameName('stats', metricKey[m]) }}</dt>
                    <dd>
                      <small v-if="m === 'hp' || m === 'atk' || m === 'def'"
                        >{{ displayNumber(stats.base[m]) }}
                        <em>+{{ displayNumber(stats[m] - stats.base[m]) }}</em></small
                      ><strong>{{
                        formatValue(stats[m], !['hp', 'atk', 'def', 'em'].includes(m))
                      }}</strong>
                    </dd>
                  </div>
                </dl>
                <p v-else class="showcase-panel">{{ t('unavailableStats') }}</p>
                <div class="showcase-panel character-set-summary">
                  <button type="button" class="character-set-button" v-bind="bindTip('sets')">
                    <span v-for="set in c.sets.filter((s) => s.count >= 2)" :key="set.key"
                      ><GameIcon kind="artifact" :item-key="set.key" :rarity="set.rarity" />{{
                        gameName('sets', set.key)
                      }}<b>{{ set.count }}</b></span
                    ><span v-if="!c.sets.some((s) => s.count >= 2)">{{ t('noSets') }}</span>
                  </button>
                  <dl class="character-substat-totals">
                    <div v-for="s in substats" :key="s.key">
                      <dt>{{ statName(s.key) }}</dt>
                      <dd>
                        {{
                          s.key.endsWith('_') ? `${s.value.toFixed(1)}%` : displayNumber(s.value)
                        }}
                      </dd>
                    </div>
                  </dl>
                  <p class="character-cv-total">
                    RV
                    <strong>{{ c.artifacts.reduce((sum, a) => sum + artifactRV(a), 0) }}%</strong> ·
                    CV <strong>{{ c.cv.toFixed(1) }}</strong>
                  </p>
                </div>
              </section>
              <section class="character-artifact-column" :aria-label="t('artifacts')">
                <template v-for="(piece, i) in pieces" :key="SLOTS[i]">
                  <button
                    v-if="piece"
                    type="button"
                    class="character-artifact-piece showcase-panel"
                    :aria-label="`${piece.name} +${piece.level}`"
                    v-bind="bindTip('piece', i)"
                  >
                    <span
                      class="character-artifact-main"
                      :class="`rarity-${piece.rarity}`"
                      :style="itemBackground(piece.rarity)"
                    >
                      <small>{{ shortStat(piece.mainStatKey) }}</small>
                      <strong>{{ mainValue(piece) }}</strong>
                      <img :src="icon('artifact', piece.setKey, piece.slotKey)" alt="" />
                      <span class="artifact-rarity-stars">{{ '★'.repeat(piece.rarity) }}</span>
                      <span class="artifact-cv" :style="{ color: piece.cvColor }"
                        >CV {{ piece.cv }}</span
                      >
                      <span class="artifact-rv" :style="{ color: piece.rvColor }"
                        >RV {{ piece.rv }}%</span
                      >
                      <span class="artifact-piece-level">+{{ piece.level }}</span>
                    </span>
                    <span class="character-artifact-subs">
                      <span v-for="s in piece.lines" :key="s.key">
                        <span class="artifact-substat-count" :title="t('artifactRollCountHint')">{{ s.upgradeCount === null ? '?' : s.upgradeCount || '' }}</span>
                        <span class="artifact-substat-name">{{ shortStat(s.key) }}</span>
                        <b>{{ formatSub(s.key, s.value) }}</b>
                        <span class="roll-bars" aria-hidden="true">
                          <i v-for="(roll, j) in s.rolls.slice(1)" :key="j" :data-quality="roll.quality" />
                        </span>
                      </span>
                    </span>
                  </button>
                  <div v-else class="showcase-panel character-artifact-empty">
                    {{ t('noArtifact') }}
                  </div></template
                >
              </section>
            </div>
            <p class="character-stats-note">{{ t('statScope') }}</p>
            <p v-if="loading" class="muted" role="status">{{ t('loadingDetails') }}</p>
            <p v-if="error" class="banner warning" role="alert">
              {{ error }}
              <button type="button" class="text-button" @click="retry++">{{ t('retry') }}</button>
            </p>
          </div>
          <PopoverAnchor v-if="tip" :reference="tip.anchor" as="span" class="visually-hidden" />
          <PopoverContent
            v-if="tip"
            as-child
            v-bind="placement"
            :side-offset="8"
            :collision-padding="8"
            fallback-axis-side-direction="start"
            class="character-tip"
            :class="{ 'character-piece-tip': activePiece }"
            @open-auto-focus="onTipOpenAutoFocus"
            @close-auto-focus="onTipCloseAutoFocus"
            @interact-outside="onTipInteractOutside"
            @escape-key-down="onTipEscapeKeyDown"
          >
            <aside
              :id="detailId"
              ref="detailPanel"
              :role="tip === pinned ? 'dialog' : 'tooltip'"
              :inert="tip !== pinned"
              :tabindex="-1"
              :aria-label="tipName"
              :aria-labelledby="undefined"
            >
              <header>
                <GameIcon
                  v-if="activePiece"
                  kind="artifact"
                  :item-key="activePiece.setKey"
                  :slot="activePiece.slotKey"
                  :rarity="activePiece.rarity"
                />
                <img
                  v-else-if="tip.kind === 'talent' || tip.kind === 'constellation'"
                  class="tip-glyph"
                  :src="
                    tip.kind === 'talent'
                      ? talentImage(tip.index)
                      : imageUrl(images?.constellations[tip.index])
                  "
                  alt=""
                />
                <div>
                  <h2>{{ tipName }}</h2>
                  <small v-if="activePiece"
                    >{{ t(activePiece.slotKey) }} +{{ activePiece.level }}　CV
                    {{ activePiece.cv }}　RV {{ activePiece.rv }}%</small
                  >
                </div>
                <button
                  v-if="tip === pinned"
                  type="button"
                  class="icon-button"
                  :aria-label="t('close')"
                  @click="closeTip(true)"
                >
                  <X :size="18" aria-hidden="true" />
                </button>
              </header>
              <div v-if="tip.kind === 'talent'" class="character-tip-subtitle">
                {{ t(TALENTS[tip.index]!)
                }}<span v-if="c.talent[TALENTS[tip.index]!] !== null"
                  >Lv. {{ talentLevel(TALENTS[tip.index]!).value }}</span
                >
              </div>
              <p v-if="tip.kind === 'constellation'" class="character-tip-subtitle">
                C{{ tip.index + 1 }} · {{ t(c.constellation > tip.index ? 'unlocked' : 'locked') }}
              </p>
              <div v-if="tip.kind === 'talent'" class="character-tip-tabs">
                <button
                  v-for="value in ['description', 'attributes'] as const"
                  :key="value"
                  type="button"
                  :aria-pressed="tab === value"
                  @click="tab = value"
                >
                  {{ t(value) }}
                </button>
              </div>
              <div v-if="activePiece" class="piece-rolls">
                <small>{{ t('estimatedRolls') }}</small>
                <div v-for="line in activePiece.lines" :key="line.key">
                  <span
                    >{{ shortStat(line.key) }} <b>{{ formatSub(line.key, line.value) }}</b></span
                  >
                  <span v-if="!line.rolls.length">—</span>
                  <span v-for="(roll, j) in line.rolls" :key="j" :data-quality="roll.quality">
                    {{ formatSub(line.key, Number(roll.value.toFixed(2))) }}
                    <small>{{ 60 + roll.quality * 10 }}%</small>
                  </span>
                </div>
              </div>
              <p v-if="loading" class="muted">{{ t('loadingDetails') }}</p>
              <p v-else-if="error" role="alert">{{ error }}</p>
              <template v-else-if="tip.kind === 'sets' || activePiece"
                ><section v-for="set in shownSets" :key="set.key" class="character-set-description">
                  <h3>{{ gameName('sets', set.key) }}</h3>
                  <div
                    v-for="bonus in setDetails[set.key]?.bonuses ?? []"
                    :key="bonus.pieces"
                    :class="{ 'inactive-set-bonus': set.count < bonus.pieces }"
                  >
                    <strong>{{ t('pieces', { count: bonus.pieces }) }}</strong><GameText
                      :text="bonus.description"
                    />
                  </div>
                </section>
                <GameText v-if="pieceLore" class="muted" :text="pieceLore"
              /></template>
              <template v-else-if="activeEntry"
                ><template v-if="tab === 'attributes' && tip.kind === 'talent'"
                  ><div v-if="tip === pinned" class="talent-preview-level">
                    <div class="talent-preview-level-heading">
                      <span id="talent-preview-level-label">{{ t('previewLevel') }}</span>
                      <output>Lv. {{ previewLevel }}</output>
                    </div>
                    <Slider
                      :model-value="[previewLevel]"
                      :min="1"
                      :max="15"
                      :step="1"
                      aria-labelledby="talent-preview-level-label"
                      @update:model-value="onPreviewLevelChange"
                    >
                      <span class="talent-preview-level-dots" aria-hidden="true">
                        <span
                          v-for="level in 15"
                          :key="level"
                          class="talent-preview-level-dot"
                          :class="{ 'is-reached': level <= previewLevel }"
                          :style="{ left: `${((level - 1) / 14) * 100}%` }"
                        />
                      </span>
                    </Slider>
                  </div>
                  <p v-if="c.talent[TALENTS[tip.index]!] === null" class="muted">
                    {{ t('previewHint') }}
                  </p>
                  <dl class="talent-attribute-table">
                    <div v-for="attr in activeAttributes" :key="attr.label">
                      <dt>{{ attr.label }}</dt>
                      <dd>{{ attributeAt(attr, previewLevel) }}</dd>
                    </div>
                  </dl></template
                ><GameText v-else :text="activeEntry.description"
              /></template>
              <p v-else class="muted">{{ t('noDetails') }}</p>
            </aside>
          </PopoverContent>
        </template>
      </Popover>
    </DialogContent>
  </Dialog>
</template>

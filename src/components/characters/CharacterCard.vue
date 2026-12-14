<script setup lang="ts">
import { Calculator, Heart, Wrench } from 'lucide-vue-next'
import { computed } from 'vue'
import GameIcon from '../GameIcon.vue'
import {
  characterArt,
  elementIcon,
  maxLevel,
  TALENTS,
  type CharacterView,
} from '../../data/characters'
import { gameName, weaponInfo } from '../../data/game'
import { hasCharacterStats } from '@gdt/game-data/stats'
import { locale, t } from '../../i18n'
import { characterGrowth } from '../../data/character-growth'

const props = defineProps<{ character: CharacterView }>()
defineEmits<{ open: []; optimize: [] }>()
const c = computed(() => props.character)
const background = computed(() => ({
  backgroundImage: `url("${characterArt(c.value.key, 'namecard')}")`,
}))
const date = computed(() =>
  c.value.obtainedAt ? new Date(c.value.obtainedAt).toLocaleDateString(locale.value) : '',
)
const levelNeed = computed(() =>
  c.value.level >= maxLevel(c.value.ascension)
    ? null
    : characterGrowth.value?.characterExp[c.value.level - 1],
)
const friendshipNeed = computed(() =>
  c.value.friendship === 10
    ? null
    : c.value.friendship
      ? characterGrowth.value?.friendshipExp?.[c.value.friendship - 1]
      : undefined,
)
const expText = (exp: number, need: number) =>
  `${exp.toLocaleString(locale.value)}/${need.toLocaleString(locale.value)}`
</script>

<template>
  <article class="roster-card">
    <div class="roster-card-backdrop" :style="background" aria-hidden="true"></div>
    <button
      type="button"
      class="roster-card-open"
      aria-haspopup="dialog"
      :aria-label="t('detailCharacter', { name: c.name })"
      @click="$emit('open')"
    >
      <div class="roster-card-main">
        <GameIcon
          kind="character"
          :item-key="c.key"
          :rarity="c.rarity ?? undefined"
          :label="c.name"
        />
        <div class="roster-card-info">
          <div class="roster-card-name">
            <img
              v-if="elementIcon(c.element)"
              :src="elementIcon(c.element)"
              alt=""
              width="20"
              height="20"
            />
            <h2>{{ c.name }}</h2>
            <span class="roster-level">Lv. {{ c.level }}/{{ maxLevel(c.ascension) }}</span>
            <span class="constellation-badge" :class="{ 'is-max': c.constellation === 6 }"
              >C{{ c.constellation }}</span
            >
            <span v-if="c.gaps.length" class="build-gaps" :title="t('needs')"
              ><Wrench :size="12" aria-hidden="true" />{{ c.gaps.length }}</span
            >
          </div>
          <div class="roster-card-progress">
            <div>
              <span
                >Lv. {{ c.level
                }}<small>{{
                  levelNeed === null
                    ? t('max')
                    : c.exp !== null && levelNeed
                      ? expText(c.exp, levelNeed)
                      : ''
                }}</small></span
              >
              <progress
                v-if="levelNeed === null || (levelNeed && c.exp !== null)"
                :value="levelNeed === null ? 1 : c.exp!"
                :max="levelNeed ?? 1"
                :aria-label="t('exp')"
              ></progress>
            </div>
            <div v-if="c.friendship !== null" class="friendship-progress">
              <span
                ><span><Heart :size="12" aria-hidden="true" /> {{ c.friendship }}</span
                ><small>{{
                  friendshipNeed === null
                    ? t('max')
                    : c.friendshipExp !== null && friendshipNeed
                      ? expText(c.friendshipExp, friendshipNeed)
                      : t('friendship')
                }}</small></span
              >
              <progress
                v-if="friendshipNeed === null || (friendshipNeed && c.friendshipExp !== null)"
                :value="friendshipNeed === null ? 1 : c.friendshipExp!"
                :max="friendshipNeed ?? 1"
                :aria-label="t('friendship')"
              ></progress>
            </div>
          </div>
          <div class="roster-talent-chips">
            <span v-for="key in TALENTS" :key="key" :title="t(key)">{{
              c.talent[key] ?? '—'
            }}</span>
          </div>
        </div>
      </div>
      <div class="roster-card-footer">
        <span v-if="c.weapon" class="roster-weapon" :title="gameName('weapons', c.weapon.key)">
          <GameIcon
            kind="weapon"
            :item-key="c.weapon.key"
            :rarity="weaponInfo(c.weapon.key)?.rarity"
          />R{{ c.weapon.refinement }}
        </span>
        <span v-else class="empty-weapon" :title="t('noWeapon')"></span>
        <span
          v-for="set in c.sets.filter((s) => s.count >= 2)"
          :key="set.key"
          class="roster-set"
          :title="gameName('sets', set.key)"
        >
          <GameIcon kind="artifact" :item-key="set.key" :rarity="set.rarity" />{{ set.count }}
        </span>
        <span class="roster-card-meta"
          ><span v-if="c.artifacts.length">CV {{ c.cv.toFixed(1) }}</span
          ><span v-if="date">{{ date }}</span></span
        >
      </div>
    </button>
    <button
      type="button"
      class="roster-calculate icon-button"
      :disabled="!hasCharacterStats(c.key)"
      :title="t('optimize')"
      :aria-label="t('optimizeCharacter', { name: c.name })"
      @click="$emit('optimize')"
    >
      <Calculator :size="17" aria-hidden="true" />
    </button>
  </article>
</template>

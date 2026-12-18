<script setup lang="ts">
import { Calculator } from 'lucide-vue-next'
import { TooltipProvider, TooltipRoot, TooltipTrigger, TooltipPortal, TooltipContent } from 'reka-ui'
</script>

<template>
  <TooltipProvider :delay-duration="200">
    <TooltipRoot>
      <TooltipTrigger as-child>
        <button type="button" class="icon-button optimizer-formula-trigger" aria-label="计算公式与范围">
          <Calculator :size="18" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent class="optimizer-formula-tooltip" :side-offset="8" :collision-padding="12" align="start">
          <strong>计算公式与范围</strong>
          <dl>
            <dt>攻击力</dt>
            <dd>（角色基础攻击 + 武器基础攻击）×（1 + 攻击力百分比之和）+ 固定攻击力之和</dd>
            <dt>生命值 / 防御力</dt>
            <dd>角色对应基础值 ×（1 + 对应百分比之和）+ 对应固定数值之和</dd>
            <dt>元素精通</dt>
            <dd>角色、武器、圣遗物及套装提供的精通直接相加</dd>
            <dt>元素充能效率</dt>
            <dd>100% + 各来源额外充能效率之和</dd>
            <dt>暴击率 / 暴击伤害 / 伤害加成</dt>
            <dd>对应基础值与各来源加成直接相加</dd>
            <dt>攻击 × 双暴期望</dt>
            <dd>攻击力 ×（1 + 暴击率 × 暴击伤害）；暴击率最高按 100% 计算，百分比以小数参与乘法，仅作排序指标，不等于技能伤害。</dd>
          </dl>
          <p>最终面板已包含角色、武器、圣遗物及已支持的套装常驻加成。百分比先相加，再乘基础值；不计队伍增益、元素共鸣和条件触发效果。</p>
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>

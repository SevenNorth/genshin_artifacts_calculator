# 圣遗物计算器

[在线使用](https://sevennorth.github.io/genshin_artifacts_calculator/) | [English](README.en.md) | [使用指南](docs/guide.md) | [更新说明](docs/releases/v0.1.1.md) | [问题反馈](https://github.com/SevenNorth/genshin_artifacts_calculator/issues)

导入自己的原神库存，按套装、主词条和面板目标搜索配装。无需登录，库存保存在本地浏览器。

![配装结果：方案面板与五件圣遗物](docs/screenshots/optimizer-results.png)

上图展示近似方案：未满足目标的属性标红，可查看缺口并继续调整条件。

## 功能

- **配装搜索**：四件套、2 + 2 或散件；筛选主词条、星级、等级与装备状态，设置最多 5 条面板属性目标，保留 1～100 套方案。
- **库存浏览**：筛选、排序角色、武器和圣遗物，查看养成、装备详情及 CV / RV。
- **快照与收藏**：切换库存快照，保存、改名或导出配装方案。
- **备份恢复**：导出完整备份，保留原始导入内容、快照、收藏和配置。

<details>
<summary>查看更多界面：配装配置、圣遗物库存、角色详情</summary>

### 配装配置

![配装配置：套装与主词条、属性目标、库存范围](docs/screenshots/optimizer-config.png)

### 圣遗物库存

![圣遗物背包：筛选、排序与装备归属](docs/screenshots/artifact-inventory.png)

### 角色详情

![角色详情：常驻面板、武器与五件圣遗物](docs/screenshots/character-details.png)

</details>

## 使用

1. 导入 GOOD / Leyline JSON。需要获取游戏数据时，可自行了解独立工具 [teyvat.me-capture](https://github.com/tawan475/teyvat.me-capture)。
2. 选择角色和武器，设置套装、主词条及面板目标，例如充能至少 200%、暴击率至少 60%。
3. 选择优化属性并开始搜索，完成后查看、收藏或导出方案。没有达标结果时，可启用近似补齐查看缺口。

只含圣遗物的文件可浏览，计算还需要角色数据。示例数值不是配装建议。公式、排序、完整操作示例及备份规则见 [使用指南](docs/guide.md)。

## 使用前请了解

- 计算使用装备当前等级及已支持的常驻加成，不模拟技能伤害、队伍增益、共鸣和条件效果。"攻击 × 双暴期望" 只是排序指标。
- 近似补齐不放宽装备筛选；手动停止后不保证获得全部候选中的最优解。导出方案不会更改游戏内装备。
- 定期导出完整备份。清理网站数据可能删除本地记录；分享导出文件前检查 UID 等个人信息。图片会请求外部服务器。
- 第三方抓取器的账号处罚与软件安全风险需自行评估，本项目不保证其安全，也不保证不会封号。
- 应用内英文尚未覆盖全部页面。完整风险说明见 [使用指南](docs/guide.md#风险与限制)。

## 本地运行

建议使用 Node 24.12+，与上游数值库的要求一致。

```sh
npm ci
npm run dev
```

生产构建使用 `npm run build`，`dist/` 可静态部署。技术栈为 Vue 3、TypeScript 和 Vite，检查与部署说明见 [开发指南](docs/guide.md#开发与检查)。

## 参考与致谢

界面与部分逻辑参考 [teyvat.me](https://teyvat.me/) 和 [teyvat.me-tracker](https://github.com/tawan475/teyvat.me-tracker)，数值与公式来自 [teyvat.me-game-data](https://github.com/tawan475/teyvat.me-game-data)。感谢原作者开放源码，改编来源及许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

本项目为非官方工具，与 HoYoverse 无隶属关系。游戏素材属于各自权利人。

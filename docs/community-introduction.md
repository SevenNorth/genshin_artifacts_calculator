# 社区介绍草稿

以下内容供选择发布平台后使用，尚未对外发布。

## 中文

做了一个原神圣遗物配装计算器，可以导入 GOOD / Leyline 数据，在自己的库存里按套装、主词条、充能、双暴等面板目标找配装。比如先要求充能至少 200%、暴击率至少 60%，再比较满足条件的方案。

可以直接在浏览器里用，不用注册，库存不上传。除了配装搜索，也能浏览角色、武器和圣遗物，保存方案、管理快照和导出备份。

计算范围是装备当前等级下的常驻面板，不含队伍增益和条件触发效果，也不是完整伤害模拟器。搜索可以手动停止，但停止后的结果不代表已经找到全部候选中的最优解。

界面和部分逻辑参考了 teyvat.me 及其开源项目，README 中列出了来源和限制。欢迎反馈使用中遇到的问题。

- [在线使用](https://sevennorth.github.io/genshin_artifacts_calculator/)
- [源码与使用说明](https://github.com/SevenNorth/genshin_artifacts_calculator)
- [问题反馈](https://github.com/SevenNorth/genshin_artifacts_calculator/issues)

## English

I built a browser-based Genshin artifact calculator that imports GOOD / Leyline inventories and searches for builds using sets, main stats, and stat targets. For example, you can require at least 200% ER and 60% CRIT Rate, then compare builds that meet those targets.

No signup is needed, and inventory stays in your browser. It also includes character and equipment browsing, saved builds, snapshots, and backups.

It calculates supported permanent stats at current equipment levels, rather than full combat damage. Team buffs and conditional effects are excluded. Searches can be stopped, but partial results do not establish the best build across the entire candidate pool.

The interface and some logic are based on teyvat.me and its open-source projects, credited in the README. Feedback and reproducible bug reports are welcome.

- [Try it](https://sevennorth.github.io/genshin_artifacts_calculator/)
- [Source and guide](https://github.com/SevenNorth/genshin_artifacts_calculator)
- [Report an issue](https://github.com/SevenNorth/genshin_artifacts_calculator/issues)

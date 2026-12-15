# AGENTS.md

## 思想

这是宪法：下面的规则未覆盖的场景，以此判断。

- **Simple is better than complex.** (Zen)
- **Flat is better than nested.** (Zen)：函数优于类，组件优于层层包装，三行重复优于过早抽象。
- **Explicit is better than implicit.** (Zen)：依赖显式传入，消息类型和计算单位显式声明，不靠模块级可变状态做隐式耦合。
- **Readability counts.** (Zen)：代码被读多于被写。从用户和业务角度命名，不用生僻词；"注释只写 Why" 的前提是代码本身能说明 What。
- **Signal-driven actors.** 每个运行上下文拥有自己的状态，通过明确的消息或接口通信。Worker 不持有 DOM 或 Vue 状态，组件不直接操作 IndexedDB，领域算法不依赖页面生命周期。
- **General-purpose modules are deeper.** (Ousterhout)：功能只做当前所需，接口按通用设计；GOOD / Leyline 格式和上游游戏数据的特例留在适配边界，不扩散到页面和通用组件。
- **YAGNI: trust internals, validate at boundaries.** 不写假想需求的防御代码；在导入、备份、存储和消息边界校验，删除胜于注释掉，不为未出现的需求保留兼容层。
- **If the implementation is hard to explain, it's a bad idea.** (Zen)

## 工程与模块边界

- 项目名为 `genshin_artifacts_calculator`，产品名为 "圣遗物计算器"。
- 使用 npm 和 `package-lock.json`；未经明确要求，不添加 `packageManager` 或 `engines`。
- 使用 Vue 3、TypeScript、Vite、Pinia、Vue Router，保持纯前端，不引入登录或账号 API。
- 保留 hash 路由和静态部署能力。
- `src/pages` 组织路由页面和交互，`src/components` 提供业务与基础 UI 组件。
- `src/stores` 管理共享工作空间状态，`src/storage` 负责 IndexedDB 和事务。
- `src/domain` 放领域类型、导入与备份校验、配装算法；保持可独立测试。
- `src/data/game.ts` 适配上游数值、名称和资源映射；`src/workers` 执行搜索并返回进度、结果和错误。
- 局部 UI 状态留在组件，需要跨页面共享或持久保存的状态才进入 store。
- 使用 Vue 的声明式渲染和生命周期，不照搬手工 DOM 初始化流程；卸载时清理监听、定时器、订阅和对应的 Worker 资源。

## 命名

- 沿用现有文件风格：Vue 组件使用 PascalCase；函数、变量使用 camelCase；类型使用 PascalCase。不为统一风格批量改名。
- 使用业务概念命名，优先沿用 `Workspace`、`Snapshot`、`Inventory`、`SearchConfig`、`BuildResult`、`SearchReport`、`SavedBuild` 等现有领域类型。
- 区分资源种类的 `key` 和具体装备实例的 `id`；相同词条不代表同一件装备。
- 布尔值优先使用 `is`、`has`、`can`、`should` 前缀，事件回调使用 `on` 前缀。
- 函数名表达实际动作，不用含糊的 `handle`、`process`、`do` 代替业务含义；模块名已提供上下文时，避免重复。
- `load` / `save` 表示本地读取 / 持久保存，`fetch` 表示网络请求，`parse` 表示解析，`build` / `to*` 表示无副作用的构造 / 转换。
- `remove` 表示从内存或 UI 移除，`delete` 表示删除持久记录，`clear` 表示清空集合或输入，`cancel` 表示放弃异步工作。
- 外部格式的原始字段保留在适配层；通过显式类型进入应用，不用 `any` 逃避边界设计。

## 界面

- 保持 teyvat.me 游客模式式的紧凑界面。
- 类似的列表页优先参考角色页布局。筛选区固定在上方，分页固定在下方，只有中间的结果区滚动。卡片和表格共用筛选、排序与页码，表格按需固定表头和名称列，避免嵌套纵向滚动。
- 保留总览、快照管理、角色、武器、圣遗物、配装计算和收藏方案。
- 只使用应用栏的模块标题，不添加重复页面标题、大横幅、口号、英文眉题、导航数量、状态圆点、页脚卡片或外部工具推广卡片。
- 不添加演示库存或演示入口；测试可使用与正常页面隔离的合成样本。
- 加载中、空数据和错误状态清楚可见；不使用静默 `catch` 掩盖失败。

## 数据与计算

- 用户库存保存在 IndexedDB，不上传，不提交真实导出文件，也不把真实数据写入测试样本或日志。
- 保留原始导入内容和重复装备实例；完整备份必须可移植且经过校验。
- 恢复备份前校验全部内容，避免部分写入；持久化操作等待事务结果，失败时不宣称已保存。
- 修改存储结构或备份版本时，明确迁移、兼容和失败处理，并记录原因。
- 复用 `@gdt/game-data` 的公式和资源映射，不在页面中重复实现游戏公式。
- 记录移植或改编的上游组件，在 `THIRD_PARTY_NOTICES.md` 保留来源和 MIT 声明。
- 明确计算单位和百分比表示，缺失数值不得默认为零并继续计算。
- 数值搜索始终在 Worker 中执行，不静默截断候选池；近似补齐不得放宽硬筛选。
- 超时或中断时明确显示搜索未完成，不宣称获得全局最优解。
- 使用说明、计算范围和排序定义见 [README.md](README.md)，行为变化时同步更新。

## 验证

- 修改 TypeScript 或 Vue 代码时执行 `npm run type-check`。
- 不默认运行全量测试或生产构建，按改动范围选择必要检查。影响导入、配装搜索或存储时执行相关测试，只有改动范围或验证结果需要时才执行全量 `npm test` 或 `npm run build`。
- 界面由用户人工验证。未经用户明确授权，不得打开、读取或操作浏览器；修改导航或侧栏时记录需要人工验证的相关行为，只有获得明确授权后才可代为走查。
- 搜索算法优先与小规模全组合结果和上游公式对照，不只测试与实现同构的逻辑。
- 纯文档改动检查链接、路径和事实一致性即可；未执行的测试或人工验收必须如实标注。

## 工作记录

- 开始任务前阅读 [PROJECT.md](PROJECT.md) 和 [TASKS.md](TASKS.md)，确认项目目标、当前重点和已有进度。
- 小任务直接记录在 `TASKS.md`；结束时更新状态、已完成内容、验证、阻塞和下一步，不只在聊天中保留进度。
- 需要解释设计原因、存在迁移风险或分阶段完成的中大型变更，再建立 `changes/active/<change-id>/`，默认只放 `proposal.md`、`tasks.md` 和 `progress.md`。
- change 完成后移入 `changes/completed/`，在 `TASKS.md` 留摘要和链接；没有实际需求时不创建空目录或模板文件。
- 项目级目标写在 `PROJECT.md`，开发规则写在本文件，操作说明写在 `README.md`；同一事实只保留一个权威位置。
- 区分已有实现、自动化验证和浏览器验收，不补写未经证实的历史进度。

## 本地文件操作

- 读取、搜索和查找本地文件优先使用 FastCtx 的 `inspect_local_file`、`grep`、`glob`，传入绝对文件路径。
- 多文件读取使用一次 `inspect_local_file` 的 `files` 参数，只读取任务所需内容。
- 返回 `Partial` 时，仅按工具给出的精确续读参数继续。
- 机械批量替换使用 FastCtx `replace`，语义修改、生成内容和小范围编辑使用 `apply_patch`。

## 中文用语

凡写中文，都要书面、地道，无翻译腔、无废话。引号用 ""，箭头用 ->，不用「」、破折号、间隔号。

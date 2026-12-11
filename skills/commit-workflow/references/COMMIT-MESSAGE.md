# 提交信息与分支规范

## Conventional Commits 格式

```text
<type>(<scope>): <subject>

- 改动事实 1（可选，简单改动可省略正文）
- 改动事实 2
```

- **语言**（按优先级判定，同一仓库不中英混杂）：
  1. **仓库明确约定**：目标仓库 `AGENTS.md` / `CONTRIBUTING.md` 写明语言时严格遵守；
  2. **既有提交历史**：未明写时看 `git log -n 10 --oneline`，已有清晰单一主语言则直接沿用；
  3. **首次询问并记住**：新仓库、无历史或历史混杂时，首次向用户确认（中文 / 英文），确认后优先写入该仓库的 `AGENTS.md`，不便改仓库文档时记入用户级默认偏好。
- **type**：决定变更性质，也常被发版工具用于计算版本号：

| type | 适用场景 | 常见发版影响 |
| :--- | :--- | :--- |
| `feat` | 新增对用户或外部消费方可见的功能 | 通常触发 minor（或 patch）发版 |
| `fix` | 修复缺陷 | 通常触发 patch 发版 |
| `refactor` | 不改变外部行为的内部结构重构 | 默认不发版（视配置） |
| `perf` | 性能优化 | 视配置可能触发 patch |
| `docs` | 纯文档、注释、流程规范（如 `AGENTS.md`、`README.md`） | 不触发发版 |
| `test` | 仅补充或调整测试 | 不触发发版 |
| `ci` | 仅修改 CI/CD 工作流或检查配置 | 不触发发版 |
| `build` | 构建系统、依赖升级或打包脚本 | 不触发发版 |
| `chore` | 仓库杂项维护、脚手架、工具脚本 | 不触发发版 |

> 涉及 `release-please`、`semantic-release` 等自动发版仓库时，**纯文档、流程规则或仅改 CI 严禁使用 `feat`/`fix`**，避免误触无意义版本发布。

- **scope**：取**最小改动单元**（模块名、包名、skill 名、领域名）；跨多个模块且无法归属到单一单元时可省略括号与 scope。
- **subject（标题）**：
  - 使用祈使句 / 动宾短语，直述做了什么；
  - 简洁明了（中文宜在 50 字内，英文宜在 72 字符内，末尾不加句号）；
  - **不要用 `+`、`、` 或过多连接词堆砌彼此独立的多件事**——如果标题写不下，通常说明这笔提交违反了原子性，应先拆分。
- **body（正文）**：
  - 用无序列表（`- `）列客观改动事实（改了哪些契约、补了哪些测试、同步了哪些文档）；
  - 冗长的背景讨论、备选方案取舍与设计动机放在 PR 描述或 ADR，不塞进 commit message。
- **破坏性变更**：按仓库约定在 type/scope 后加 `!` 并在页脚写 `BREAKING CHANGE: <说明>`；未要求指定版本时不擅自添加 `Release-As:` 等发版指令页脚。

## 正反例对照

### 好的标题与正文

```text
fix(styles): 将全局滚动条样式放入 base 层避免覆盖组件隐藏规则

- 将 * 通用滚动条规则包裹在 @layer base 中，使 @layer components 内的 scrollbar-width: none 正常生效
```

```text
feat(commit-workflow): add reusable commit workflow skill

- Add SKILL.md and reference guides for atomic boundaries, commit messages, and AGENTS.md templates
- Register commit-workflow in README.md Available Skills table
```

### 避免的写法

- `feat: 新增提交规范、修了个 README 错字 + 顺手升级依赖` → 堆砌了三件独立的事，应拆成三笔提交。
- `fix: update files` / `chore: wip` → 信息量接近于零，无法从 `git log` 判断变更边界。
- `feat(docs): 补充提交流程规范` → 纯文档误用 `feat`，在自动发版仓库会误触发版本升级；应改为 `docs(agents): ...`。

## 分支命名参考

仓库未另行指定时，推荐采用：

```text
<type>/<scope>-<简述>
```

- `type` 对应变更性质（如 `feat`、`fix`、`docs`、`refactor`、`chore`）；
- `scope` 取最内层模块，跨模块时可省略；
- 简述用小写英文或拼音，词间用 `-`（例如 `fix/handler-search-encoding`、`feat/commit-workflow`）；
- 同一功能的需求文档（PRD）与实施优先归属同一功能分支，避免为同一需求另开孤立的文档分支；跨功能的独立流程规范可用 `docs/<topic>` 分支。

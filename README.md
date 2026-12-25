# 降智雷达 · ChatGPT IQ Check

把 [CodexRadar](https://codexradar.com/) 公开的 RadarBench 分数做成一个每天自动刷新的静态看板：
模型 × 推理档位矩阵、逐题明细、日桶趋势曲线、降智信号标记。

> **免责声明**
> 本项目是**非官方**项目，与 OpenAI 无任何关联。
> 分数是第三方基准测试分数，**不是心理学 IQ**，也不代表模型的通用能力。
> 数据版权归 codexradar.com 所有。

**部署后**地址（Pages 尚未启用）：<https://dev-of-mc-yzy15.github.io/ChatGPT-IQ-Check/>

---

## 它做什么 / 不做什么

**做**

- 展示 CodexRadar 的 RadarBench 加权分数（0–`score_max`，当前 150）与覆盖率、评分状态。
- 给出「本轮雷达」：模型 × 档位（低 / 中 / 高 / 极高 / 最高 / 极限）的分数矩阵，点开可看逐题得分、耗时、成本。
- 给出「RadarBench 趋势」：按日桶聚合的历史曲线，缺口断开、空心点表示 provisional、红点标出降智信号。
- 给出「社区体感」：近 24 小时 1–10 星人工评分的水平条与票数，只列出有票的档位，票数 < 3 的淡化；与基准分不混算。
- 顶部新鲜度横幅：数据检查时间、最近评分时间、本轮更新时间，超 48h / 7d 两级告警。
- 深浅色主题、键盘可达（跳过链接 / 焦点样式）、错误边界与空态。

**不做**

- 不自己跑模型评测、不自己算分数——分数与覆盖率都来自上游数据；只有降智标记是前端按上游历史自行判定的，规则见[降智信号判定](#降智信号判定)。
- 没有后端、没有数据库、不存任何密钥。
- 不在浏览器里直连第三方接口——抓取与裁剪都在 GitHub Actions 里完成。

## 技术栈

- React 19 · TypeScript 5 · Vite 8 · Vitest 5 · 原生 CSS 变量（无 UI 框架）· 自绘 SVG 图表（无图表库）
- 视觉体系走设计令牌（`src/styles/tokens.css`），规范见 `docs/superpowers/specs/2026-11-01-visual-design-tokens.md`：暗色工业质感、单一强调色、数字等宽右对齐
- 字体自托管（Inter / JetBrains Mono 的 latin 子集 woff2，约 94 KB），不依赖 Google Fonts CDN——实测直连超时

Node 版本要求：**>= 24**。

## 目录结构

```
src/
  App.tsx               页面组合：本轮雷达 / 趋势 / 关于 三个 tab
  components/           RoundMatrix RoundDetail CommunityRatings CandidateTable
                        TrendChart TrendControls FreshnessBanner ThemeToggle SkipLink ErrorBoundary
  data/loader.ts        拉取 + 校验 public/data/*.json，带超时与错误态
  lib/derive.ts         纯函数：排序 / Δ / 降智点 / 日桶 / 矩阵
  lib/format.ts         格式化：分数、耗时、成本、时间
  lib/useTheme.ts       主题读写与系统偏好跟随
  styles/theme.css      CSS 变量与基础样式
  types.ts              数据契约类型
scripts/
  refresh.mjs           抓取 CLI：拉上游 → 归一化 → 校验 → 原子写入
  lib.mjs               纯函数：上游响应转换、合并、计分（有单测覆盖）
  contract.mjs          双端共用的数据契约校验，管道落盘前与浏览器加载后各跑一次
public/data/
  radar-bench.json      候选分数 + 历史序列
  round.json            本轮逐题明细
  status.json           抓取状态与新鲜度
  ratings.json          社区体感（1–10 星，可选项，缺了不影响其它区块）
  four-task.json        四题加权 150 分（现行协议：46 配置 × 24 批次）
tests/                  Vitest 单测与组件测试 + fixtures
```

## 数据源

**上游在 2026-10-27 换了评测协议**：旧的 10 题 / 64 题口径被 `codex-four-weighted-150-v2`（四题加权 150 分）取代。旧接口随后下线，新数据改用静态 JSON 提供。项目因此同时维护两条管道。

### 旧 RadarBench 与站点概览兜底

| 用途                                         | 地址                                                                                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 候选目录                                     | `https://codexradar.com/data/radar-bench-binding.json`                                                                                           |
| 单候选分数 + 历史                            | 以 `radar-bench-binding.json` 声明的 `transport_origin` + `endpoint_path` 为准；当前声明为 `https://api.codexradar.com/api/v1/radar-bench-score` |
| 本轮看板                                     | `https://codexradar.com/degradation-codex-latest.json`                                                                                           |
| **兜底源**（binding 不可用或分数停更 ≥7 天） | `https://codexradar.com/` 首页内嵌的 `<script id="home-overview-data">`                                                                          |

旧协议候选、分数与本轮端点带 coverage、历史与分类分。首页概览是另一套四题评分协议，只有分数、成本与耗时；落盘时使用 `site-overview-codex-four` 标识，不与旧协议混算。

### 现行协议（四题加权）

| 用途             | 地址                                                       |
| ---------------- | ---------------------------------------------------------- |
| 24 批次历史分数  | `https://codexradar.com/data/intelligence-trends.json`     |
| 当前轮逐任务明细 | `https://codexradar.com/data/codex-four-task-results.json` |

四个任务：**秦始皇 60 + 庞贝 45 + 鹈鹕 22.5 + 糖果 22.5 = 150**。单项内部 0–100，乘权重计入总分。与旧 RadarBench 的 0–150 **不可横向比较**。

### 可选源

| 用途                 | 地址                                                              |
| -------------------- | ----------------------------------------------------------------- |
| 社区体感（24h 星级） | `https://codexradar.com/api/model-ratings?view=public&window=24h` |

社区体感是**可选源**：抓不到时整轮照常成功，只是不写 `ratings.json`，前端那张卡片显示不可用，不把 `status.ok` 打成 false。它也不进 `status.errors` —— 可选功能的故障不该升格成全站告警。

### 停用

`/data/intelligence-efficiency.json`（旧 fallback）、`/api/v1/table`（410）、`/api/intelligence-efficiency-metrics`（502）、`/api/radar-insights`（502）。

全部匿名可拉，**不需要任何密钥**。

## 本地开发

```bash
npm ci
npm run dev        # 开发服务器（base 为 /ChatGPT-IQ-Check/）
npm test           # 跑一遍测试
npm run build      # tsc -b + vite build，产物在 dist/
npm run preview    # 预览构建产物
```

> `vite.config.ts` 里 `base` 固定为 `/ChatGPT-IQ-Check/`，所以本地访问要带上这个前缀：
> <http://localhost:5173/ChatGPT-IQ-Check/>

## 刷新数据

```bash
npm run refresh           # 抓取并写入 public/data/
npm run refresh -- --force  # 内容没变也强制重写（重置时间戳）
```

行为要点：

- 旧链路按 `radar-bench-binding.json` 的 `transport_origin` + `endpoint_path` 请求单候选分数（并发 4），并读取 `degradation-codex-latest.json`（降智轮明细）。binding 缺失 endpoint 声明时才兼容旧路径 `/api/radar-bench-score`。当前声明的 API 返回 `404 RadarBench is not installed`，因此不能把旧评分 API 说成可用。
- 最多尝试 3 次（指数退避），仅网络错误与 429 / 5xx 重试，其余 4xx 立即失败；单个候选失败时**回退到上一次已提交的数据**，不写坏数据。
- 成功数低于 `min(候选数, max(30, 候选数 × 80%))`（下限不超过候选总数）时整体失败、退出码 1，不会覆盖已有 JSON。
- 写入是**原子的**（临时文件 + rename），不会出现半截 JSON。
- **幂等**：忽略 `generated_at` / `checked_at` / `fetch_id` 后内容相同就不重写，避免 Actions 里产生空提交。

### 回滚坏数据

如果某次刷新写进了坏数据：**先禁用 `refresh-data` 的 schedule**，再 `git revert` 那个数据 commit 并重新部署。
顺序很重要——不禁用定时任务的话，下一次 cron 会把坏数据再写一遍。

## 部署（GitHub Pages）

三个 workflow：

| 文件                                 | 触发                                      | 作用                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`           | `pull_request` 与手动 `workflow_dispatch` | `npm ci --ignore-scripts` + `npm audit --omit=dev --audit-level=high --registry=https://registry.npmjs.org/` + `npm test` + `npm run build`（build 含 `tsc -b`、`typecheck:scripts`）+ `npm run check:base` + `npm run check:eol` + `npm run verify:assets` + `npm run e2e`（真 Chromium，先 `npx playwright install --with-deps chromium`）→ PR 闸门 |
| `.github/workflows/refresh-data.yml` | 每天 UTC 00:30 + 手动                     | 跑 `refresh.mjs`，有变化就提交 `public/data/`（带 `[skip ci]`），失败自动开 issue                                                                                                                                                                                                                                                                     |
| `.github/workflows/deploy.yml`       | push 到 main、`refresh-data` 完成后、手动 | `npm ci --ignore-scripts` + `npm test` + `npm run build` → 上传产物 → 部署 Pages                                                                                                                                                                                                                                                                      |

> **为什么 refresh 提交后还要靠 `workflow_run` 触发部署？**
> 用 `GITHUB_TOKEN` 推送产生的 `push` 事件**不会**触发其他 workflow（GitHub 的防递归规则），
> 而 commit message 里的 `[skip ci]` 又把 push 触发彻底关掉。
> 所以 deploy 额外监听 `refresh-data` 的 `completed` 事件——这个事件不受防递归规则限制，
> 并且用 `conclusion == 'success'` 门控，刷新失败时不会把旧产物重新部署一遍。

### 首次启用（需手动操作一次）

> **首次 push 之前上面这个地址打不开，是预期行为**：`origin/main` 目前只有一个 `Initial commit`，
> 本地领先 90 多个尚未推送的 commit，Pages 也还没启用。先 push 到 main 并走完下面三步，地址才会有内容。

1. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。
2. 确认 **Settings → Actions → General → Workflow permissions** 允许读写（workflow 内已声明最小权限）。
3. 手动跑一次 `refresh-data` workflow 或直接 push 到 main，触发首次部署。

不需要配置任何 secret，用的是默认 `GITHUB_TOKEN`。

## 数据契约

五份 JSON 都由 `scripts/refresh.mjs` 生成（`ratings.json` 为可选项，抓不到就不写），结构由 `scripts/contract.mjs` 校验（前端 loader 加载时复用同一份），前端 `src/types.ts` 与之对应。

### `radar-bench.json`

```jsonc
{
  "schema_version": 1,
  "generated_at": "ISO8601",
  "checked_at": "ISO8601",
  "benchmark": "radar-bench",
  "score_version": "…",
  "score_max": 150,
  "candidates": [
    {
      "model": "gpt-6.1-sol",
      "effort": "high",
      "score": 126.9,
      "coverage": 1.0,
      "required_tasks": 64,
      "score_status": "complete",
      "graded_runs_count": 87,
      "source_scores": {
        "…": {
          "score": 0,
          "coverage": 0,
          "required_tasks": 0,
          "graded_runs_count": 0,
        },
      },
      "statistics": {
        "sample_count": 0,
        "elapsed_ms_mean": null,
        "api_equivalent_usd_mean": null,
      },
      "latest_graded_at": "ISO8601",
      "history": [
        {
          "at": "ISO8601",
          "score": 124.1,
          "coverage": 1.0,
          "required_tasks": 64,
          "score_status": "complete",
        },
      ],
    },
  ],
}
```

### `round.json`

```jsonc
{
  "schema_version": 1,
  "generated_at": "ISO8601",
  "checked_at": "ISO8601",
  "source_schema": "…",
  "round": {
    "id": "…",
    "status": "…",
    "started_at": "ISO8601",
    "completed_at": "ISO8601",
    "updated_at": "ISO8601",
    "taskset_version": "…",
    "task_count": 64,
    "timings": {},
  },
  "tasks": [
    {
      "id": "…",
      "category": "…",
      "title_zh": "…",
      "title_en": "…",
      "weight": 1,
      "required": true,
    },
  ],
  "candidates": [
    {
      "model": "gpt-6.1-sol",
      "effort": "high",
      "score": 126.9,
      "score_max": 150,
      "score_status": "complete", // complete | partial
      "scored_tasks": 64,
      "total_tasks": 64,
      "tasks": [
        {
          "task_id": "…",
          "status": "…",
          "reward": 1,
          "seconds": 12.3,
          "cost_usd": 0.01,
        },
      ],
      "totals": {
        "seconds": 0,
        "cost_usd": 0,
        "cost_known_tasks": 0,
        "cost_unknown_tasks": 0,
      },
      "animation": null, // 或 { status, score, scores, reason, seconds, cost_usd, asset_url, asset_sha256 }
    },
  ],
}
```

### `status.json`

```jsonc
{
  "checked_at": "ISO8601",
  "ok": true,
  "benchmark": "radar-bench",
  "candidates_ok": 34,
  "candidates_total": 34,
  "binding_total": 34, // 上游声明的候选数，含被丢弃的
  "reused_count": 0, // 抓取失败、回退到旧数据的候选数
  "missing_count": 0, // 抓取失败且无旧数据、被丢弃的候选数
  "round_ok": true,
  "latest_graded_at": "ISO8601",
  "min_latest": "ISO8601", // 参与候选里最旧的评分时间
  "stale_count": 0, // 评分超过 7 天（或时间未知）的候选数
  "round_updated_at": "ISO8601",
  "stale_days": 0, // 分数与轮次两者的较大值；null = 上游没给，未知不等于 0
  "score_stale_days": 0, // 只看分数：横幅「分数已超过 7 天未更新」按它判
  "round_stale_days": 0, // 只看降智轮次：轮次久不更新不等于分数过期，单独点名
  "score_source": "radar-bench-api", // 或 site-overview：本轮分数取自哪条路
  "errors": [],
}
```

`stale_days` 是历史字段，取分数与轮次的**较大值**。只看它会把「轮次 8 天没开新轮、分数昨天刚涨」也说成"数据过期"，所以横幅改读拆开的两个口径，分数过期与轮次待更新分别定性。

### `ratings.json`（可选）

```jsonc
{
  "schema_version": 1,
  "generated_at": "ISO8601",
  "checked_at": "ISO8601",
  "window": "rolling_24h",
  "window_hours": 24,
  "source_updated_at": "ISO8601", // 上游 updated_at；缺失为 null
  "timezone": "Asia/Shanghai",
  "total_slots": 56, // 上游声明的档位总数（含无人投票的）
  "ratings": [
    {
      "id": "gpt-6-astra-max",
      "model": "gpt-6-astra",
      "effort": "max",
      "label": "GPT-6 Astra max",
      "average": 8.4,
      "count": 9,
    },
  ],
}
```

- **只落有票的档位**：上游对 56 个 model-effort 各发一行，无票的是 `average: null, count: 0`，全量落盘只会变成几十行「—」，还会把 `rated/total` 的比例埋掉。
- 星级刻度是 **1–10**，与 RadarBench 的 0–150 是两套口径，**不参与任何排序或换算**。
- `id` 是 `model-effort` 的扁平串，档位从右往左取（model 自己带连字符）。未知档位退回最后一个连字符，新档位不会整条消失。
- 契约允许 `ratings` 为空数组：窗口内没人投票是「没有体感」，不是「数据坏了」。

### `four-task.json`（现行四题协议）

```jsonc
{
  "schema_version": 1,
  "protocol": "codex-four-weighted-150-v2",
  "score_max": 150,
  "round": {
    "id": "codex-four-20261116-current-auth-5c",
    "label": "2026-11-16",
    "completed_at": "ISO8601",
    "expected": 184,
    "graded": 184, // 题级：184 个任务全部评分
    "asset_prefix": "/assets/codex-four-task-20261116-current--",
  },
  "tasks": [
    { "id": "combined", "title_zh": "秦始皇", "weight": 60, "max": 100 },
    // pompeii 庞贝 45 / pelican 鹈鹕 22.5 / candy 糖果 22.5
  ],
  "candidates": [
    {
      "model": "gpt-6.1-sol",
      "effort": "low",
      "score": 113.175,
      "score_status": "complete",
      "latest_at": "ISO8601",
      "tasks": [
        {
          "id": "combined",
          "score": 69,
          "raw_total": 80.5,
          "capped": true,
          "seconds": 254.19,
          "cost_usd": 0.166,
        },
        // candy 额外带 correct: true/false，score 恒为 100 或 0
      ],
      "totals": { "seconds": 1193.5, "cost_usd": 0.53 },
      "history": [{ "at": "ISO8601", "score": 113.175 }],
    },
  ],
  "batches": [
    { "id": "…", "label": "2026-11-16", "completed_at": "…", "points": 46 },
  ],
}
```

不变量（`assertFourTaskShape` 逐条校验）：

- `tasks` 必须**正好**是这四个 id，且 `weight` 之和 `=== score_max`。上游增删任务必然改变总分口径，静默放行会让「分数跳变」被误读成「模型降智」。
- `candidates[].score` 必须等于 `history` 末点，否则表格和曲线讲的不是同一件事。
- `history` 按时间**升序**（趋势图按数组顺序连线，乱序会画出折返锯齿）。
- `score` 落在 `[0, score_max]`；`capped: true` 表示原始分被规则上限压过（如核心关系不全）。
- 转换层拒绝 `all_graded !== true` 的轮次：缺题时总分是「不完整」，不是「低」。

与 `radar-bench.json` 的 **0–150 不可横向比较**——两套题不同。前端把它们放在两个独立 tab 里，不合并、不换算。

- 抓取失败时**不写文件**，盘上保留上一轮结果；前端按它自己的 `checked_at` 显示陈旧。

### 动画资产：已本地化并渲染

上游给每个候选都配了一段降智动画——自包含 HTML（内联脚本）。上游 `asset_url` 形如 `/assets/degradation-….html.txt`，本地落盘时去掉那个 `.txt` 变成 `.html`，内容与 `asset_sha256` 都不变，别把 `public/assets/` 里的真实文件名当成上游形状。这些产物**不是本项目的代码**：版权归 codexradar.com，见 [NOTICE](./NOTICE)。

- 34 个产物已逐个比对上游 `asset_sha256` 后落在 `public/assets/`，随站点一起发布。**不在浏览器里直接 iframe 上游地址**：上游给的是站点根绝对路径，与 Pages 的 base `/ChatGPT-IQ-Check/` 冲突，直连必然 34/34 全 404。
- 路径由 `src/lib/asset.ts` 的 `assetUrl()` 剥成 basename、按 `localAssetName()` 把末尾 `.html.txt` 换成 `.html`，再经 `urlFor()` 拼上 base；上游路径前缀一律丢掉。
- 详情页用 `<details>` 折叠，**展开时才挂出 iframe**（外加 `loading="lazy"`），34 个候选不会一起抢首屏带宽。
- **产物必须按 `.html` 落盘，不能留 `.html.txt`。** 静态托管按扩展名回 `content-type`，`.html.txt` 只会拿到 `text/plain`，iframe 用 `src` 加载出来就是一屏源码，脚本自然也不跑。这条映射在 `assetUrl()` 与 `scripts/verify-assets.mjs` 里各有一份同规则的副本（两侧都有测试钉住），只认末尾的 `.html.txt`、其余名字原样返回，改一处必须同步改另一处。
- **iframe 走 `src`，不走 `srcDoc`。** `srcDoc` 生成的子文档会继承父文档的 CSP，而 `index.html` 的 `script-src` 只放行父页面自己那一个 hash，34 个产物里 23 个靠内联 `<script>` 驱动交互，会被 `script-src-elem` 全部挡掉，线上只剩静帧。`src` 指向真实 URL 的子文档有自己的 policy container，不继承父 CSP，产物自己的脚本正常执行。产物本身自包含（内联脚本 + 绝对 URL 字体，无存储 API、无 `top`/`parent` 依赖），适合沙箱。
- iframe 用 `sandbox="allow-scripts"`，**不要**再加 `allow-same-origin`——动画靠内联 `<script>` 跑，而一旦同源，sandbox 的隔离基本失效。
- `index.html` 的 CSP 另有 `font-src 'self' data: https://fonts.gstatic.com`，并在 `style-src` 里放行 `https://fonts.googleapis.com`。少数产物仍引外部 Google Fonts；`src` 方案下子文档本不继承父 CSP，这两条是留给「万一退回 `srcDoc` 或将来产物内联进父页」时的兜底——`font-src` 缺省会落回 `default-src 'self'`，字体一律被拒。**`script-src` 不因此放宽**，仍是 `'self'` 加那一个 hash，没引入 `'unsafe-inline'`。
- 接新批次时：先下载，逐个比对 `asset_sha256`；不等就重抓，仍不等就记进失败清单，别把错文件硬塞进目录。入库文件名按 `localAssetName()` 把上游 basename 末尾的 `.html.txt` 改成 `.html`，只动后缀、内容与哈希不动。
- 详情页同时显示校验和的前 8 位（`<code>` 可选中复制，悬停看全文），方便人肉核对产物与数据是否对得上。

## 降智信号判定

前端只做展示，判定规则写在 `src/lib/derive.ts`：

> 相邻日桶分数下降 **≥ 5 分**，且覆盖率 **≥ 90%**、评分状态为 `complete` → 标记为降智点（红点）。

## 测试

```bash
npm test          # 单次
npm run test:watch
```

覆盖纯函数（排序 / Δ / 日桶 / 矩阵 / 格式化）、loader 的错误态、抓取脚本的转换与去重、以及主要组件的渲染与交互。
fixtures 在 `tests/fixtures/`，是从上游真实响应裁剪出的样本。

### 端到端测试

上面的单测全跑在 jsdom 上：不放 CSP、不做 MIME 检查、不跑布局。子路径失效与 CSP 写歪造成的整页白屏，只有真浏览器能兜住，所以另有 Playwright 基线：

```bash
npx playwright install chromium   # 只需一次，二进制约 150 MB，不进 node_modules
npm run e2e
```

- 只用 Chromium，单 worker；脚本自己 `npm run build` 后起 `vite preview`（端口 4321），跑完退出。前置构建过就置 `E2E_PREBUILT=1` 跳过构建，CI 走这条路。
- preview 由 `tests/e2e/global-setup.ts` 以 detached 方式拉起，playwright 不跟踪它——受限令牌下收尾的 `taskkill` 会失败，交给 webServer 会一直吊着不退。已有同端口服务在跑时直接复用。
- 覆盖两个 spec：`base-path.spec.ts` 验根路径重定向到子路径、脚本/样式逐个可达且 MIME 正确、缺失资源当前是 200 + `text/html`（SPA fallback 语义，改成真 404 时断言要同步改）、全程零 CSP 违规/零 console 错误、真实业务内容上屏且 `/data/` 恰 3 次；`animation-csp.spec.ts`：点进详情、展开折叠，按子 frame 的 `requestAnimationFrame` 调用计数判产物内联脚本**真的执行过**（不是「iframe 出现了」）；要求子文档与父文档零 CSP 违规、零 console 错误、零未捕获异常；钉 `sandbox` 只有 `allow-scripts`、产物 `content-type` 必须 `text/html`。两类断言缺一不可：只留「零违规」会被「放宽了但漏别处」蒙过去，只留「脚本跑了」会被「父 CSP 压根没生效」蒙过去。
- 首次跑要现装 chromium；CI 里已接在 `npm run build` 之后，装了系统依赖。

## 许可

[AGPL-3.0-or-later](./LICENSE)，第三方数据与商标说明见 [NOTICE](./NOTICE)。

源码仓库：<https://github.com/dev-of-mc-yzy15/ChatGPT-IQ-Check>

`public/data/` 下的数据与 `public/assets/` 下的动画产物均不在本项目 AGPL 再许可范围内，版权归 codexradar.com 所有；本项目仅展示并链接来源。
本项目不保证数据准确性——分数受样本量、覆盖率、任务集版本影响。与 OpenAI 无关联。

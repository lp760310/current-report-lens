# 半年报对比分析网页

这是一个可部署的 MVP，用于对比泡泡玛特与迪士尼自 2021 年以来的半年度财报表现，并保留公司切换、半年报输入、媒体评价、AI 综合评价和学习栏 AI 问答接口。

## 本地运行

进入项目目录后执行：

```bash
npm start
```

访问：

```text
http://localhost:3000
```

健康检查：

```text
http://localhost:3000/api/health
```

## Render 部署说明

本项目已调整为 Render Web Service 可运行版本：

- `server.js`：Node Web Server，负责静态页面、`/api/analyze`、`/api/chat` 和 `/api/health`。
- `package.json`：`npm start` 已改为 `node server.js`。
- `render.yaml`：可选的 Render 配置文件。
- 服务会监听 `process.env.PORT || 3000`，并绑定 `0.0.0.0`，适合 Render 部署。

Render 创建 Web Service 时建议填写：

| 项目 | 设置 |
|---|---|
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | Free 或 Starter |

## 环境变量

真实 AI 功能需要在 Render 后台配置：

```text
OPENAI_API_KEY=你的 OpenAI API Key
AI_MODEL=gpt-5.4-mini
AI_CHAT_MODEL=gpt-5.4-mini
```

如果暂时不配置 `OPENAI_API_KEY`，网页主体仍可打开，点击“AI 综合评价”会回退到本地规则分析，学习栏 AI 问答会提示未连接真实 GPT 后端。

## 数据接口预留

- 主数据在 `data/reports.json`。
- 新公司可追加到 `companies` 数组。
- 新半年报可通过页面表单临时加入，也可以写入 `data/reports.json` 或替换为数据库 API。
- `status` 建议使用 `reported`、`derived`、`pending`、`user-input`，避免正式披露数据与拆分估算混用。
- 财报明细表会自动派生收入同比、利润同比、利润率变化、数据等级等指标。
- 中文版 PDF 可以放在 `attachments` 字段。跨域远程 PDF 在浏览器中可能表现为“打开”而不是直接下载；正式部署建议把 PDF 缓存到自己的对象存储/CDN 后作为附件下载。
- 泡泡玛特 POP LAND 目前公开披露更偏战略叙述，未见独立乐园收入分部；页面已单列为“乐园与体验业务”，便于后续录入客流、票务、园区零售和活动 KPI。

## AI 接口

`/api/analyze` 是 AI 综合评价接口：

- 环境变量 `OPENAI_API_KEY`
- 可选环境变量 `AI_MODEL`
- 前端点击“AI 综合评价”会先请求 `/api/analyze`，失败时自动回退到本地规则分析。

`/api/chat` 是学习栏 AI 问答接口：

- 环境变量 `OPENAI_API_KEY`
- 可选环境变量 `AI_CHAT_MODEL`，未设置时使用 `AI_MODEL`，再默认到 `gpt-5.4-mini`
- 前端会把当前对比公司、财报明细、媒体摘要和学习栏术语一起提交给 GPT，便于围绕本页数据问答。

## 后续真实数据接入建议

- 迪士尼：SEC EDGAR company facts / 10-Q / 10-K，按 fiscal Q1+Q2、Q3+Q4 聚合半年度。
- 泡泡玛特：HKEX News、公司 IR PDF、年报/中报表格抽取，年度数据用 FY-H1 得出 H2。
- 财经媒体：仅保存标题、来源、发布时间、摘要、链接和观点标签，不保存全文。
- AI：将结构化财务数据、媒体摘要、管理层指引输入模型，输出固定评分项与引用链。
- 附件：对中文 PDF 做定期下载、文件指纹校验和对象存储归档，前端只读附件清单。

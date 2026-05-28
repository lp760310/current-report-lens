# 半年报对比分析网页

这是一个可部署的 MVP，用于对比泡泡玛特与迪士尼自 2021 年以来的半年度财报表现，并保留公司切换、半年报输入、媒体评价和 AI 综合评价接口。

## 本地运行

静态文件可直接部署。由于浏览器直接打开本地 JSON 可能被跨域限制，建议本地预览：

```bash
python3 -m http.server 8080
```

访问 `http://localhost:8080`。

## 数据接口预留

- 主数据在 `data/reports.json`。
- 新公司可追加到 `companies` 数组。
- 新半年报可通过页面表单临时加入，也可以写入 `data/reports.json` 或替换为数据库 API。
- `status` 建议使用 `reported`、`derived`、`pending`、`user-input`，避免正式披露数据与拆分估算混用。
- 财报明细表会自动派生收入同比、利润同比、利润率变化、数据等级等指标。
- 中文版 PDF 可以放在 `attachments` 字段。跨域远程 PDF 在浏览器中可能表现为“打开”而不是直接下载；正式部署建议把 PDF 缓存到自己的对象存储/CDN 后作为附件下载。
- 泡泡玛特 POP LAND 目前公开披露更偏战略叙述，未见独立乐园收入分部；页面已单列为“乐园与体验业务”，便于后续录入客流、票务、园区零售和活动 KPI。

## AI 接口

`api/analyze.js` 是 Vercel Serverless Function 风格接口：

- 环境变量 `OPENAI_API_KEY`
- 可选环境变量 `AI_MODEL`
- 前端点击“AI 综合评价”会先请求 `/api/analyze`，失败时自动回退到本地规则分析。

`api/chat.js` 是学习栏 AI 问答接口：

- 环境变量 `OPENAI_API_KEY`
- 可选环境变量 `AI_CHAT_MODEL`，未设置时使用 `AI_MODEL`，再默认到 `gpt-5.4-mini`
- 前端会把当前对比公司、财报明细、媒体摘要和学习栏术语一起提交给 GPT，便于围绕本页数据问答。
- 采用 OpenAI Responses API；官方模型页说明最新模型可通过 Responses API 和客户端 SDK 使用，生产模型可按成本/质量在 `gpt-5.5`、`gpt-5.4`、`gpt-5.4-mini` 等之间切换。

## 线上部署

推荐路线：

1. 推到 GitHub。
2. 在 Vercel 新建项目，Framework 选 `Other` 或静态项目。
3. 配置 `OPENAI_API_KEY`。
4. 如需更强分析质量，配置 `AI_MODEL=gpt-5.5`；如需控制成本，配置 `AI_CHAT_MODEL=gpt-5.4-mini`。
5. 部署后访问 Vercel 域名。

如果只需要静态展示，也可以部署到 Netlify、Cloudflare Pages 或 GitHub Pages；但 GitHub Pages 不能直接运行 `api/analyze.js`，需要把 AI 接口放到独立后端。

## 后续真实数据接入建议

- 迪士尼：SEC EDGAR company facts / 10-Q / 10-K，按 fiscal Q1+Q2、Q3+Q4 聚合半年度。
- 泡泡玛特：HKEX News、公司 IR PDF、年报/中报表格抽取，年度数据用 FY-H1 得出 H2。
- 财经媒体：仅保存标题、来源、发布时间、摘要、链接和观点标签，不保存全文。
- AI：将结构化财务数据、媒体摘要、管理层指引输入模型，输出固定评分项与引用链。
- 附件：对中文 PDF 做定期下载、文件指纹校验和对象存储归档，前端只读附件清单。

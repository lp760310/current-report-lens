const state = {
  data: null,
  metric: "revenue",
  selected: ["9992.HK", "DIS"],
};

const formatters = {
  revenue: (value, company) => `${value.toFixed(2)} ${company.unit}`,
  profit: (value, company) => `${value.toFixed(2)} ${company.unit}`,
  margin: (value) => `${value.toFixed(1)}%`,
  revenueYoY: (value) => formatPercent(value),
  profitYoY: (value) => formatPercent(value),
  marginDelta: (value) => formatPointDelta(value),
};

const metricLabels = {
  revenue: "收入",
  profit: "净利润",
  margin: "利润率",
  revenueYoY: "收入同比",
  profitYoY: "利润同比",
  marginDelta: "利润率变化",
};

const colors = ["#0b6f6a", "#d84f2a"];

async function bootstrap() {
  const response = await fetch("./data/reports.json");
  state.data = await response.json();
  populateSelectors();
  bindEvents();
  render();
}

function populateSelectors() {
  const options = state.data.companies
    .map((company) => `<option value="${company.ticker}">${company.name} (${company.ticker})</option>`)
    .join("");

  const a = document.querySelector("#company-a");
  const b = document.querySelector("#company-b");
  a.innerHTML = options;
  b.innerHTML = options;
  a.value = state.selected[0];
  b.value = state.selected[1];
}

function bindEvents() {
  document.querySelector("#company-a").addEventListener("change", (event) => {
    state.selected[0] = event.target.value;
    render();
  });

  document.querySelector("#company-b").addEventListener("change", (event) => {
    state.selected[1] = event.target.value;
    render();
  });

  document.querySelectorAll(".metric-tab").forEach((button) => {
    button.addEventListener("click", () => {
      state.metric = button.dataset.metric;
      document.querySelectorAll(".metric-tab").forEach((tab) => tab.classList.remove("active"));
      button.classList.add("active");
      renderChart();
    });
  });

  document.querySelector("#run-ai").addEventListener("click", runAiAnalysis);
  document.querySelector("#intake-form").addEventListener("submit", handleIntake);
  document.querySelector("#chat-form").addEventListener("submit", handleChat);
}

function getCompanies() {
  return state.selected.map((ticker) => state.data.companies.find((company) => company.ticker === ticker));
}

function render() {
  renderStatus();
  renderChart();
  renderMetricCards();
  renderTable();
  renderMedia();
  renderAttachments();
  renderExperience();
  renderLearning();
  renderLocalAnalysis();
}

function renderStatus() {
  const companies = getCompanies();
  const periods = new Set(companies.flatMap((company) => company.reports.map((report) => report.period)));
  document.querySelector("#coverage-title").textContent = `${periods.size} 个半年度观察期`;
  document.querySelector("#coverage-subtitle").textContent = companies
    .map((company) => `${company.shortName}: ${company.reports[0]?.period || "N/A"}-${company.reports.at(-1)?.period || "N/A"}`)
    .join(" / ");
}

function renderChart() {
  const companies = getCompanies();
  const periods = [...new Set(companies.flatMap((company) => company.reports.map((report) => report.period)))].sort();
  const series = companies.map((company, companyIndex) => ({
    company,
    color: colors[companyIndex],
    values: periods.map((period) => {
      const report = company.reports.find((item) => item.period === period);
      if (!report || report.status === "pending") return null;
      if (state.metric === "margin") return report.profitMargin;
      if (state.metric === "revenueYoY") return percentChange(report.revenue, getPreviousYearReport(company, period)?.revenue);
      if (state.metric === "profitYoY") return percentChange(report.profit, getPreviousYearReport(company, period)?.profit);
      if (state.metric === "marginDelta") {
        const previous = getPreviousYearReport(company, period);
        return previous ? report.profitMargin - previous.profitMargin : null;
      }
      return report[state.metric];
    }),
  }));

  const values = series.flatMap((line) => line.values).filter((value) => Number.isFinite(value));
  const max = Math.max(...values, 1);
  const min = state.metric === "margin" ? Math.min(...values, 0) : 0;
  const width = 940;
  const height = 360;
  const pad = { top: 24, right: 26, bottom: 54, left: 64 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const x = (index) => pad.left + (periods.length === 1 ? plotWidth / 2 : (plotWidth * index) / (periods.length - 1));
  const y = (value) => pad.top + plotHeight - ((value - min) / (max - min || 1)) * plotHeight;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((tick) => {
    const value = min + (max - min) * tick;
    const yy = y(value);
    return `<g><line x1="${pad.left}" x2="${width - pad.right}" y1="${yy}" y2="${yy}" stroke="#e5e8ee"/><text x="12" y="${yy + 4}" fill="#6b7280" font-size="12">${formatAxis(value)}</text></g>`;
  });

  const lines = series
    .map((line) => {
      const points = line.values
        .map((value, index) => (Number.isFinite(value) ? `${x(index)},${y(value)}` : null))
        .filter(Boolean);
      const circles = line.values
        .map((value, index) => {
          if (!Number.isFinite(value)) return "";
          return `<circle cx="${x(index)}" cy="${y(value)}" r="5" fill="${line.color}"><title>${line.company.shortName} ${periods[index]}: ${formatters[state.metric](value, line.company)}</title></circle>`;
        })
        .join("");
      return `<polyline fill="none" stroke="${line.color}" stroke-width="3" points="${points.join(" ")}"/>${circles}`;
    })
    .join("");

  document.querySelector("#chart").innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${metricLabels[state.metric]}趋势图">
      <rect x="0" y="0" width="${width}" height="${height}" rx="8" fill="#fbfcfd"/>
      ${grid.join("")}
      ${periods
        .map((period, index) => `<text x="${x(index)}" y="${height - 18}" text-anchor="middle" fill="#5f6673" font-size="12">${period}</text>`)
        .join("")}
      ${lines}
    </svg>
    <div class="legend">
      ${series.map((line) => `<span><i style="background:${line.color}"></i>${line.company.shortName}</span>`).join("")}
      <span>当前指标：${metricLabels[state.metric]}</span>
    </div>`;
  renderChartInsights();
}

function formatAxis(value) {
  if (["margin", "revenueYoY", "profitYoY"].includes(state.metric)) return `${value.toFixed(0)}%`;
  if (state.metric === "marginDelta") return `${value.toFixed(0)}pct`;
  return value >= 10 ? value.toFixed(0) : value.toFixed(1);
}

function renderChartInsights() {
  const companies = getCompanies();
  document.querySelector("#chart-insights").innerHTML = companies
    .map((company) => {
      const reports = company.reports.filter((report) => report.status !== "pending");
      const latest = reports.at(-1);
      const previous = latest ? getPreviousYearReport(company, latest.period) : null;
      const peakRevenue = reports.reduce((best, report) => (report.revenue > best.revenue ? report : best), reports[0]);
      const peakMargin = reports.reduce((best, report) => (report.profitMargin > best.profitMargin ? report : best), reports[0]);
      const yoy = latest && previous ? percentChange(latest.revenue, previous.revenue) : null;
      return `<div class="insight-chip">
        <strong>${company.shortName}</strong>
        <span>最新期 ${latest?.period || "-"} 收入同比 ${formatPercent(yoy)}</span>
        <span>收入峰值 ${peakRevenue?.period || "-"} / ${peakRevenue ? formatters.revenue(peakRevenue.revenue, company) : "-"}</span>
        <span>利润率峰值 ${peakMargin?.period || "-"} / ${peakMargin ? formatters.margin(peakMargin.profitMargin) : "-"}</span>
      </div>`;
    })
    .join("");
}

function renderTable() {
  const companies = getCompanies();
  const rows = companies
    .flatMap((company) =>
      company.reports.map((report) => ({
        company,
        report,
      })),
    )
    .sort((a, b) => a.report.period.localeCompare(b.report.period) || a.company.shortName.localeCompare(b.company.shortName));

  document.querySelector("#report-table").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>期间</th>
          <th>公司</th>
          <th>收入</th>
          <th>净利润</th>
          <th>利润率</th>
          <th>收入同比</th>
          <th>利润同比</th>
          <th>利润率变化</th>
          <th>数据等级</th>
          <th>状态</th>
          <th>核心变化</th>
          <th>来源</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(({ company, report }) => {
            const status = report.status === "reported" ? "ok" : report.status === "pending" ? "wait" : "";
            const previous = getPreviousYearReport(company, report.period);
            const revenueYoY = growthRate(report.revenue, previous?.revenue, report.status);
            const profitYoY = growthRate(report.profit, previous?.profit, report.status);
            const marginDelta = marginChange(report.profitMargin, previous?.profitMargin, report.status);
            return `<tr>
              <td>${report.period}</td>
              <td>${company.shortName}</td>
              <td>${report.status === "pending" ? "-" : formatters.revenue(report.revenue, company)}</td>
              <td>${report.status === "pending" ? "-" : formatters.profit(report.profit, company)}</td>
              <td>${report.status === "pending" ? "-" : formatters.margin(report.profitMargin)}</td>
              <td>${revenueYoY}</td>
              <td>${profitYoY}</td>
              <td>${marginDelta}</td>
              <td>${qualityBadge(report.status)}</td>
              <td><span class="badge ${status}">${report.statusLabel}</span></td>
              <td>${report.notes}</td>
              <td>${sourceLinks(report.sources)}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
}

function renderMetricCards() {
  const companies = getCompanies();
  document.querySelector("#metric-cards").innerHTML = companies
    .map((company) => {
      const reported = company.reports.filter((report) => report.status !== "pending");
      const latest = reported.at(-1);
      const previous = latest ? getPreviousYearReport(company, latest.period) : null;
      const first = reported[0];
      const revenueCagr = first && latest ? annualizedGrowth(first.revenue, latest.revenue, periodDistance(first.period, latest.period) / 2) : null;
      const marginDelta = latest && previous ? latest.profitMargin - previous.profitMargin : null;
      const profitGrowth = latest && previous ? percentChange(latest.profit, previous.profit) : null;

      return `<div class="metric-card">
        <div class="metric-title">
          <strong>${company.shortName}</strong>
          <span>${latest?.period || "-"}</span>
        </div>
        <dl>
          <div><dt>最新利润率</dt><dd>${latest ? formatters.margin(latest.profitMargin) : "-"}</dd></div>
          <div><dt>利润同比</dt><dd>${formatPercent(profitGrowth)}</dd></div>
          <div><dt>利润率同比变化</dt><dd>${formatPointDelta(marginDelta)}</dd></div>
          <div><dt>收入年化增速</dt><dd>${formatPercent(revenueCagr)}</dd></div>
          <div><dt>风险观察</dt><dd>${company.riskWatch || "关注收入质量、利润率和现金流匹配度。"}</dd></div>
        </dl>
      </div>`;
    })
    .join("");
}

function sourceLinks(sources = []) {
  if (!sources.length) return "-";
  return sources.map((source) => `<a href="${source.url}" target="_blank" rel="noreferrer">${source.label}</a>`).join(" / ");
}

function renderMedia() {
  const companies = getCompanies();
  const media = companies.flatMap((company) => company.media.map((item) => ({ company, item })));
  document.querySelector("#media-list").innerHTML = media
    .map(
      ({ company, item }) => `<div class="media-item">
        <h3>${company.shortName} · ${item.source}</h3>
        <p>${item.summary}</p>
        <p><a href="${item.url}" target="_blank" rel="noreferrer">查看来源</a></p>
      </div>`,
    )
    .join("");
}

function renderAttachments() {
  const companies = getCompanies();
  const attachments = companies.flatMap((company) => (company.attachments || []).map((item) => ({ company, item })));
  document.querySelector("#attachment-list").innerHTML = attachments
    .map(
      ({ company, item }) => `<div class="attachment-item">
        <div>
          <strong>${company.shortName} · ${item.title}</strong>
          <p>${item.note}</p>
        </div>
        <a href="${item.url}" target="_blank" rel="noreferrer" download>下载/打开 PDF</a>
      </div>`,
    )
    .join("");
}

function renderExperience() {
  const companies = getCompanies();
  const rows = companies.flatMap((company) => (company.experience || []).map((item) => ({ company, item })));
  document.querySelector("#experience-table").innerHTML = `
    <table>
      <thead>
        <tr>
          <th>公司</th>
          <th>业务口径</th>
          <th>可量化数据</th>
          <th>披露状态</th>
          <th>分析用途</th>
          <th>来源</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            ({ company, item }) => `<tr>
              <td>${company.shortName}</td>
              <td>${item.scope}</td>
              <td>${item.metric}</td>
              <td><span class="badge ${item.status === "standalone" ? "ok" : "wait"}">${item.statusLabel}</span></td>
              <td>${item.analysis}</td>
              <td>${sourceLinks(item.sources)}</td>
            </tr>`,
          )
          .join("")}
      </tbody>
    </table>`;
}

function renderLearning() {
  const lessons = state.data.learning || [];
  document.querySelector("#learning-list").innerHTML = lessons
    .map(
      (item) => `<details class="lesson">
        <summary>${item.term}</summary>
        <p>${item.explanation}</p>
        <p><strong>本页怎么用：</strong>${item.usage}</p>
      </details>`,
    )
    .join("");
}

function renderLocalAnalysis() {
  document.querySelector("#ai-output").innerHTML = buildLocalAnalysis(getCompanies());
}

async function runAiAnalysis() {
  const output = document.querySelector("#ai-output");
  output.textContent = "正在生成综合评价...";
  const companies = getCompanies();
  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companies }),
    });
    if (!response.ok) throw new Error("AI endpoint unavailable");
    const payload = await response.json();
    output.innerHTML = payload.html || escapeHtml(payload.text || "");
    document.querySelector("#ai-status").textContent = "已调用后端 AI 接口";
  } catch {
    output.innerHTML = buildLocalAnalysis(companies);
    document.querySelector("#ai-status").textContent = "后端未配置，已使用本地规则";
  }
}

async function handleChat(event) {
  event.preventDefault();
  const input = document.querySelector("#chat-input");
  const text = input.value.trim();
  if (!text) return;

  appendChatMessage("user", text);
  input.value = "";
  const status = document.querySelector("#chat-status");
  status.textContent = "GPT 正在分析本页数据...";

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: text,
        companies: getCompanies(),
        learning: state.data.learning || [],
      }),
    });
    const responseText = await response.text();
    const payload = parseJson(responseText);
    if (!response.ok) throw new Error(payload.error || "Chat endpoint unavailable");
    appendChatMessage("assistant", payload.text || "没有拿到有效回答。");
    status.textContent = `已调用 GPT：${payload.model || "OpenAI"}`;
  } catch (error) {
    appendChatMessage("assistant", `当前还没有连接到真实 GPT 后端。部署到 Vercel 并设置 OPENAI_API_KEY 后，这里会直接调用 /api/chat 回答问题。当前状态：${error.message}`);
    status.textContent = "GPT 未连接，已显示配置提示。";
  }
}

function appendChatMessage(role, text) {
  const messages = document.querySelector("#chat-messages");
  const item = document.createElement("div");
  item.className = `chat-message ${role}`;
  item.textContent = text;
  messages.append(item);
  messages.scrollTop = messages.scrollHeight;
}

function buildLocalAnalysis(companies) {
  const cards = companies.map((company) => {
    const reported = company.reports.filter((report) => report.status !== "pending");
    const first = reported[0];
    const latest = reported.at(-1);
    const growth = first && latest ? ((latest.revenue - first.revenue) / first.revenue) * 100 : 0;
    const margin = latest?.profitMargin || 0;
    const quality = Math.max(20, Math.min(96, growth * 0.25 + margin * 1.1 + 42));
    const risk = Math.max(18, Math.min(90, company.riskScore));

    return `
      <div>
        <strong>${company.shortName}</strong>：${company.aiThesis}
        <div class="rating-row"><span>成长性</span><div class="bar"><span style="width:${Math.round(quality)}%"></span></div><b>${Math.round(quality)}</b></div>
        <div class="rating-row"><span>风险暴露</span><div class="bar"><span style="width:${Math.round(risk)}%"></span></div><b>${Math.round(risk)}</b></div>
      </div>`;
  });

  return `
    ${cards.join("")}
    <p><strong>综合判断</strong>：泡泡玛特更像高弹性的全球消费 IP 公司，关键变量是 Labubu 等头部 IP 的生命周期、海外渠道扩张和库存纪律；迪士尼更像多业务现金流平台，关键变量是流媒体利润率、体育版权成本、乐园客流和 IP 片单周期。若做半年报跟踪，建议把“收入增速、利润率、经营现金流、单一 IP/单一业务依赖、管理层指引变化”设为固定评分项。</p>
  `;
}

function getPreviousYearReport(company, period) {
  const match = period.match(/^(\d{4})(H[12])$/);
  if (!match) return null;
  return company.reports.find((report) => report.period === `${Number(match[1]) - 1}${match[2]}` && report.status !== "pending");
}

function percentChange(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function growthRate(current, previous, status) {
  if (status === "pending") return "-";
  return formatPercent(percentChange(current, previous));
}

function marginChange(current, previous, status) {
  if (status === "pending" || !Number.isFinite(current) || !Number.isFinite(previous)) return "-";
  return formatPointDelta(current - previous);
}

function annualizedGrowth(start, end, years) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || years <= 0) return null;
  return (Math.pow(end / start, 1 / years) - 1) * 100;
}

function periodDistance(start, end) {
  const parse = (period) => {
    const match = period.match(/^(\d{4})H([12])$/);
    return match ? Number(match[1]) * 2 + Number(match[2]) : 0;
  };
  return Math.max(1, parse(end) - parse(start));
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "-";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

function formatPointDelta(value) {
  if (!Number.isFinite(value)) return "-";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}pct`;
}

function qualityBadge(status) {
  const labels = {
    reported: ["ok", "原始披露"],
    derived: ["", "拆分估算"],
    "user-input": ["", "人工输入"],
    pending: ["wait", "待披露"],
  };
  const [className, label] = labels[status] || ["", status];
  return `<span class="badge ${className}">${label}</span>`;
}

function handleIntake(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const ticker = String(form.get("ticker")).trim();
  const company = state.data.companies.find((item) => item.ticker.toLowerCase() === ticker.toLowerCase());
  if (!company) {
    alert("当前演示数据里没有这个公司。后续可通过 data/reports.json 增加公司主数据。");
    return;
  }
  const revenue = Number(form.get("revenue"));
  const profit = Number(form.get("profit"));
  company.reports.push({
    period: String(form.get("period")).trim(),
    revenue,
    profit,
    profitMargin: revenue ? (profit / revenue) * 100 : 0,
    status: "user-input",
    statusLabel: "用户输入",
    notes: escapeHtml(String(form.get("notes") || "用户新增半年度数据")),
    sources: [],
  });
  company.reports.sort((a, b) => a.period.localeCompare(b.period));
  event.currentTarget.reset();
  render();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function parseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return { error: "本地静态预览没有启用 /api/chat" };
  }
}

bootstrap();

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.AI_CHAT_MODEL || process.env.AI_MODEL || "gpt-5.4-mini";
  if (!apiKey) {
    response.status(501).json({ error: "OPENAI_API_KEY is not configured" });
    return;
  }

  const { question, companies = [], learning = [] } = request.body || {};
  if (!question || typeof question !== "string") {
    response.status(400).json({ error: "Question is required" });
    return;
  }

  const input = [
    {
      role: "system",
      content:
        "你是一名中文上市公司财报学习助手。只基于用户提供的页面数据、财报口径和媒体摘要回答；如果数据不足，要明确说明。回答要专业但易懂，并提醒哪些数据是已披露、拆分估算或待披露。",
    },
    {
      role: "user",
      content: [
        "页面数据如下：",
        JSON.stringify({ companies, learning }, null, 2),
        "",
        `用户问题：${question}`,
      ].join("\n"),
    },
  ];

  const aiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input,
    }),
  });

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    response.status(502).json({ error: errorText });
    return;
  }

  const payload = await aiResponse.json();
  response.status(200).json({
    model,
    text: payload.output_text || "GPT 未返回可展示文本。",
  });
}

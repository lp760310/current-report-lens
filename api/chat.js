function extractTextFromOpenAIResponse(payload) {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }

  const parts = [];
  const output = Array.isArray(payload?.output) ? payload.output : [];

  for (const item of output) {
    if (typeof item?.text === "string") parts.push(item.text);
    if (typeof item?.content === "string") parts.push(item.content);

    if (Array.isArray(item?.content)) {
      for (const content of item.content) {
        if (typeof content?.text === "string") parts.push(content.text);
        if (typeof content?.output_text === "string") parts.push(content.output_text);
        if (typeof content?.content === "string") parts.push(content.content);
      }
    }
  }

  return parts.map((text) => text.trim()).filter(Boolean).join("\n\n");
}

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
      max_output_tokens: 900,
    }),
  });

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    response.status(502).json({ error: errorText });
    return;
  }

  const payload = await aiResponse.json();
  const text = extractTextFromOpenAIResponse(payload);

  response.status(200).json({
    model,
    text: text || "GPT 已返回结果，但当前版本未能解析出文本。请检查 Render Logs。",
  });
}

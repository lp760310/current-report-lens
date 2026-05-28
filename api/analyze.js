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
  const model = process.env.AI_MODEL || "gpt-5.4-mini";

  if (!apiKey) {
    response.status(501).json({ error: "OPENAI_API_KEY is not configured" });
    return;
  }

  const body = request.body || {};
  const prompt = [
    "你是一名上市公司财报分析师。请用中文输出一段适合网页展示的综合评价。",
    "要求：区分已披露数据、年度拆分数据、待披露数据；比较两家公司成长性、利润质量、风险和下一期跟踪重点；不要编造数据。",
    JSON.stringify(body.companies || [], null, 2),
  ].join("\n\n");

  const aiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: prompt,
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
    text: text || "AI 已返回结果，但当前版本未能解析出文本。请检查 Render Logs。",
  });
}

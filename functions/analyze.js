// 小老板识货 Cloudflare Pages Function
// 路径: /analyze  (POST)
// 调 agnes 视觉模型，失败 fallback 到 mock 数据

const AGNES_API_URL = "https://apihub.agnes-ai.com/v1/chat/completions";
const AGNES_MODEL = "agnes-2.0-flash";

// 从 Cloudflare 环境变量读 API Key
async function getAgnesKey(env) {
  return env.AGNES_API_KEY || "";
}

// Mock 数据（API 失败时使用）
const MOCK_RESULT = {
  summary: "识别到 4 类商品，库存整体正常，矿泉水需补货（演示数据）",
  categories: [
    { name: "方便面", estimated_count: 12, percentage: 35, status: "normal" },
    { name: "矿泉水", estimated_count: 4, percentage: 20, status: "low" },
    { name: "米袋", estimated_count: 8, percentage: 25, status: "normal" },
    { name: "纸巾", estimated_count: 6, percentage: 20, status: "low" }
  ],
  restock_suggestions: [
    { item: "矿泉水", priority: "high", quantity: "10", reason: "库存占比仅 20%" },
    { item: "纸巾", priority: "medium", quantity: "5", reason: "库存占比 20%" }
  ],
  total_skus: 4
};

const SYSTEM_PROMPT = `你是一个便利店货架分析专家。请仔细看这张货架图片，按颜色和形状分 8 类商品，估算每类数量和占比，给出库存状态和补货建议。

返回 JSON 格式（不要用 markdown 包裹）：
{
  "summary": "整体判断（一句话）",
  "categories": [
    {"name": "商品类别", "estimated_count": 数字, "percentage": 数字, "status": "low|normal|high"}
  ],
  "restock_suggestions": [
    {"item": "商品名", "priority": "high|medium|low", "quantity": "数字", "reason": "原因"}
  ],
  "total_skus": 总类别数
}`;

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "invalid JSON body" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let imageBase64 = body.image_base64 || "";
  if (!imageBase64) {
    return new Response(
      JSON.stringify({ ok: false, error: "missing image_base64" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }
  if (imageBase64.includes(",")) {
    imageBase64 = imageBase64.split(",", 1)[1];
  }

  const apiKey = await getAgnesKey(env);
  if (!apiKey) {
    // 没配 key → 直接 mock
    return new Response(
      JSON.stringify({ ok: true, result: MOCK_RESULT, note: "no AGNES_API_KEY, using mock" }),
      { headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 50000); // 50s
    const resp = await fetch(AGNES_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: AGNES_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "请分析这张货架图片：" },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${imageBase64}` }
              }
            ]
          }
        ],
        max_tokens: 1500,
        temperature: 0.3
      }),
      signal: ctrl.signal
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      return new Response(
        JSON.stringify({ ok: true, result: MOCK_RESULT, note: `agnes ${resp.status}, using mock` }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    const data = await resp.json();
    let content = data?.choices?.[0]?.message?.content || "";

    // 提取 JSON
    if (content.includes("```json")) {
      content = content.split("```json")[1].split("```")[0].trim();
    } else if (content.includes("```")) {
      content = content.split("```")[1].split("```")[0].trim();
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      return new Response(
        JSON.stringify({ ok: true, result: MOCK_RESULT, note: "JSON parse error, using mock" }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true, result: parsed }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: true, result: MOCK_RESULT, note: `error: ${e.message}, using mock` }),
      { headers: { "Content-Type": "application/json" } }
    );
  }
}

// CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

// Health check（GET /analyze）
export async function onRequestGet() {
  return new Response(
    JSON.stringify({ ok: true, service: "shopkeeper-cf", version: "1.0" }),
    { headers: { "Content-Type": "application/json" } }
  );
}
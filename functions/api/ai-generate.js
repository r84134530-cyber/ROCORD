
async function callGemini(model, instructions, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: instructions }]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.8,
            maxOutputTokens: 4096
          }
        }),
        signal: controller.signal
      }
    );

    const raw = await response.text();

    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Gemini returned an invalid response.");
    }

    return {
      ok: response.ok,
      status: response.status,
      data
    };

  } catch (error) {
    if (error.name === "AbortError") {
      return {
        ok: false,
        status: 408,
        error: "Request timed out."
      };
    }

    return {
      ok: false,
      status: 502,
      error: error.message
    };

  } finally {
    clearTimeout(timeout);
  }
}

export async function onRequestGet() {
  return Response.json({
    success: true,
    message: "ROCORD AI endpoint is online.",
    endpoint: "ai-generate",
    status: "READY"
  });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return Response.json(
        { error: "Gemini API key is not configured." },
        { status: 500 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Invalid request JSON." },
        { status: 400 }
      );
    }

    const prompt = String(body.prompt || "").trim();
    const type = String(body.type || "custom").slice(0, 40);
    const language = String(body.language || "Romanian").slice(0, 40);
    const complexity = String(body.complexity || "medium").slice(0, 40);

    if (prompt.length < 10 || prompt.length > 2000) {
      return Response.json(
        {
          error: "Prompt must contain between 10 and 2000 characters."
        },
        { status: 400 }
      );
    }

    const instructions = `
You are ROCORD AI, a professional Discord server structure designer.

Create a complete, attractive and creative Discord server structure.

SERVER CONFIGURATION:
Server type: ${type}
Language: ${language}
Complexity: ${complexity}

USER REQUEST:
${prompt}

DESIGN STYLE:

Use emojis and Unicode symbols creatively:
❖ ◈ ⌗ 〢 ┊ ・ ︱ 》 « » 『 』 「 」 ✦ ✧ ⋆ ╰ ╯

DESIGN RULES:

1. Every category must have an appropriate emoji or symbol.
2. Every channel must have an appropriate emoji or symbol.
3. Do not use the same emoji everywhere.
4. Match emojis to the purpose of each channel.
5. Keep names readable and professional.
6. Use consistent formatting.
7. Use the requested language.
8. Create realistic categories and channels.
9. Do not generate empty categories.
10. Create useful roles.
11. Use different valid HEX role colors.
12. Match the selected complexity.
13. Create original names.
14. Avoid excessive decoration.

CHANNEL TYPES:
- text
- voice
- announcement

OUTPUT FORMAT:

Return ONLY valid JSON.
Do not use Markdown.
Do not add explanations outside JSON.

Use exactly this structure:

{
  "name": "Server name",
  "description": "Server description",
  "categories": [
    {
      "name": "📌・INFORMAȚII",
      "channels": [
        {
          "name": "📢・anunțuri",
          "type": "announcement",
          "description": "Official announcements"
        },
        {
          "name": "📜・regulament",
          "type": "text",
          "description": "Server rules"
        },
        {
          "name": "🔊・General Voice",
          "type": "voice",
          "description": "General voice channel"
        }
      ]
    }
  ],
  "roles": [
    {
      "name": "👑 Founder",
      "color": "#E5B800",
      "permissions": [
        "View Channels",
        "Send Messages"
      ]
    },
    {
      "name": "🛡️ Administrator",
      "color": "#E74C3C",
      "permissions": [
        "View Channels",
        "Send Messages"
      ]
    },
    {
      "name": "👤 Member",
      "color": "#5865F2",
      "permissions": [
        "View Channels",
        "Send Messages"
      ]
    }
  ]
}
`;

    const models = [
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite"
    ];

    let result = null;
    let usedModel = null;
    let lastError = null;

    for (let i = 0; i < models.length; i++) {
      const model = models[i];

      const attempt = await callGemini(
        model,
        instructions,
        env.GEMINI_API_KEY
      );

      if (attempt.ok) {
        result = attempt.data;
        usedModel = model;
        break;
      }

      lastError = attempt;

      const canFallback =
        attempt.status === 503 ||
        attempt.status === 429 ||
        attempt.status === 408 ||
        attempt.status === 502;

      if (!canFallback || i === models.length - 1) {
        break;
      }
    }

    if (!result) {
      const status = lastError?.status || 502;

      return Response.json(
        {
          error:
            status === 503 || status === 429
              ? "Both Gemini models are currently unavailable. Please try again later."
              : status === 408
                ? "Gemini took too long to respond. Please try again."
                : "Gemini generation failed.",
          details:
            lastError?.data?.error?.message ||
            lastError?.error ||
            "Unknown Gemini error."
        },
        {
          status: status === 429 ? 429 : 502
        }
      );
    }

    const generatedText =
      result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!generatedText) {
      return Response.json(
        {
          error: "Gemini returned an empty response. Please try again."
        },
        { status: 502 }
      );
    }

    let server;

    try {
      server = JSON.parse(generatedText);
    } catch {
      return Response.json(
        {
          error: "Gemini generated invalid JSON. Please try again."
        },
        { status: 502 }
      );
    }

    if (
      typeof server.name !== "string" ||
      !Array.isArray(server.categories) ||
      !Array.isArray(server.roles)
    ) {
      return Response.json(
        {
          error: "Gemini returned an incomplete server structure."
        },
        { status: 502 }
      );
    }

    if (
      server.categories.length > 30 ||
      server.roles.length > 30
    ) {
      return Response.json(
        {
          error: "Generated structure is too large."
        },
        { status: 502 }
      );
    }

    const totalChannels = server.categories.reduce(
      (total, category) =>
        total +
        (Array.isArray(category.channels)
          ? category.channels.length
          : 0),
      0
    );

    if (totalChannels > 100) {
      return Response.json(
        {
          error: "Generated structure contains too many channels."
        },
        { status: 502 }
      );
    }

    return Response.json({
      success: true,
      server,
      model: usedModel
    });

  } catch (error) {
    return Response.json(
      {
        error: "Could not generate the server structure.",
        details: error.message
      },
      { status: 500 }
    );
  }
}

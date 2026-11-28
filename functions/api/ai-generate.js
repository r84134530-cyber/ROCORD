
const MODEL = "gemini-3.5-flash-lite";

async function callGemini(instructions, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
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
            temperature: 0.6,
            maxOutputTokens: 2048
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
      return {
        ok: false,
        status: response.status,
        error: "Gemini returned an invalid response."
      };
    }

    return {
      ok: response.ok,
      status: response.status,
      data
    };

  } catch (error) {
    return {
      ok: false,
      status: error.name === "AbortError" ? 408 : 502,
      error: error.name === "AbortError"
        ? "Gemini response timed out."
        : error.message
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
        { success: false, error: "Gemini API key is missing." },
        { status: 500 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { success: false, error: "Invalid request JSON." },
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
          success: false,
          error: "Prompt must contain between 10 and 2000 characters."
        },
        { status: 400 }
      );
    }

    const instructions = `
You are ROCORD AI, a Discord server structure generator.

Create a useful and professional Discord server.

SERVER TYPE: ${type}
LANGUAGE: ${language}
COMPLEXITY: ${complexity}

USER REQUEST:
${prompt}

RULES:
- Use appropriate emojis and symbols in category and channel names.
- Keep names readable and consistent.
- Create realistic categories and channels.
- Include text, voice and announcement channel types.
- Use valid HEX colors for roles.
- Do not create empty categories.
- Avoid excessive decoration.
- Respect the requested language.
- Keep the structure compact and useful.

OUTPUT:
Return ONLY valid JSON. No Markdown or explanations.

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
          "name": "💬・general",
          "type": "text",
          "description": "General conversation"
        },
        {
          "name": "🔊・General Voice",
          "type": "voice",
          "description": "Voice conversations"
        }
      ]
    }
  ],
  "roles": [
    {
      "name": "👑 Founder",
      "color": "#E5B800",
      "permissions": ["View Channels", "Send Messages"]
    },
    {
      "name": "🛡️ Administrator",
      "color": "#E74C3C",
      "permissions": ["View Channels", "Send Messages"]
    },
    {
      "name": "👤 Member",
      "color": "#5865F2",
      "permissions": ["View Channels", "Send Messages"]
    }
  ]
}

Generate a compact structure appropriate to the selected complexity.
`;

    const attempt = await callGemini(
      instructions,
      env.GEMINI_API_KEY
    );

    if (!attempt.ok) {
      const status = attempt.status;

      return Response.json(
        {
          success: false,
          error:
            status === 429
              ? "Gemini rate limit reached. Please try again shortly."
              : status === 503
                ? "Gemini is temporarily unavailable. Please try again."
                : status === 408
                  ? "Gemini took too long to respond. Please try again."
                  : "Gemini generation failed.",
          details:
            attempt.data?.error?.message ||
            attempt.error ||
            "Unknown Gemini error."
        },
        {
          status: [400, 401, 403, 429, 503].includes(status)
            ? status
            : 502
        }
      );
    }

    const generatedText =
      attempt.data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!generatedText) {
      return Response.json(
        {
          success: false,
          error: "Gemini returned an empty response."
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
          success: false,
          error: "Gemini generated invalid JSON. Please try again."
        },
        { status: 502 }
      );
    }

    if (
      !server ||
      typeof server.name !== "string" ||
      !Array.isArray(server.categories) ||
      !Array.isArray(server.roles)
    ) {
      return Response.json(
        {
          success: false,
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
          success: false,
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
          success: false,
          error: "Generated structure contains too many channels."
        },
        { status: 502 }
      );
    }

    return Response.json({
      success: true,
      server,
      model: MODEL
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        error: "Could not generate the server structure.",
        details: error.message
      },
      { status: 500 }
    );
  }
}

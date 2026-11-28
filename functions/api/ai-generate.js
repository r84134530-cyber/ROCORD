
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
        { error: "Prompt must contain between 10 and 2000 characters." },
        { status: 400 }
      );
    }

    const instructions = `
You are ROCORD AI, a professional Discord server structure designer.

Create an attractive, creative and realistic Discord server.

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
3. Do not repeat the same emoji everywhere.
4. Keep names readable and professional.
5. Use consistent formatting.
6. Match the user's requested language.
7. Do not create empty categories.
8. Create useful roles with different colors.
9. Match the selected complexity.
10. Create original names instead of blindly copying examples.

CHANNEL TYPES:
- text
- voice
- announcement

ROLE COLORS:
Use valid HEX colors, for example #5865F2.

OUTPUT:
Return ONLY valid JSON.
No Markdown or explanations.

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
`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    let response;

    try {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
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
    } catch (error) {
      if (error.name === "AbortError") {
        return Response.json(
          {
            error: "Gemini is taking too long to respond. Please try again."
          },
          { status: 504 }
        );
      }

      return Response.json(
        {
          error: "Could not connect to Gemini.",
          details: error.message
        },
        { status: 502 }
      );
    } finally {
      clearTimeout(timeout);
    }

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      return Response.json(
        {
          error: "Gemini returned an invalid response."
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          error: "Gemini API request failed.",
          details: result.error?.message || "Unknown API error"
        },
        { status: 502 }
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

    if (server.categories.length > 30 || server.roles.length > 30) {
      return Response.json(
        {
          error: "Generated structure is too large. Please try again."
        },
        { status: 502 }
      );
    }

    const totalChannels = server.categories.reduce(
      (total, category) =>
        total + (Array.isArray(category.channels) ? category.channels.length : 0),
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
      server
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


export async function onRequestPost({ request, env }) {
  try {
    if (!env.GEMINI_API_KEY) {
      return Response.json(
        { error: "Gemini API key is not configured." },
        { status: 500 }
      );
    }

    const body = await request.json();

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

Your task is to generate a complete, attractive and creative Discord server structure.

SERVER CONFIGURATION:
Server type: ${type}
Language: ${language}
Complexity: ${complexity}

USER REQUEST:
${prompt}

DESIGN STYLE:

Create a visually attractive Discord server using emojis and Unicode symbols.

Use these symbols creatively:
❖ ◈ ⌗ 〢 ┊ ・ ︱ 》 « » 『 』 「 」 ✦ ✧ ⋆ ╰ ╯

Use emojis according to the purpose of each channel.

CATEGORY EXAMPLES:
📌・INFORMAȚII
❖ COMMUNITY
🎮・GAMING
🚔・DEPARTAMENTE
💼・MANAGEMENT
🛡️・STAFF
🔊・VOICE CHANNELS
📂・RESURSE

CHANNEL EXAMPLES:
📢・anunțuri
📜・regulament
💬・discuții
📸・media
🎮・gaming
🔒・staff-chat
📋・staff-logs
🎫・support
🔊・General Voice
🎙️・Meeting Room
❖・general
◈・informații
〢・comenzi

IMPORTANT DESIGN RULES:

1. Every category must have an appropriate emoji or decorative symbol.
2. Every channel should have an appropriate emoji or symbol.
3. Do not use the same emoji for every channel.
4. Match emojis to the actual purpose of each channel.
5. Use decorative Unicode symbols naturally.
6. Keep names readable and professional.
7. Avoid excessive decoration.
8. Use consistent formatting throughout the server.
9. Use the requested language.
10. Create realistic categories and channels based on the user's description.
11. Do not generate empty categories.
12. Create useful roles with appropriate permissions.
13. Use different role colors.
14. Make the structure detailed according to the selected complexity.
15. Do not blindly copy the examples. Create original names based on the user's request.

CHANNEL TYPES:
- text
- voice
- announcement

ROLE COLORS:
Use valid HEX colors, for example #5865F2.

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
        "Send Messages",
        "Manage Channels"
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

    const response = await fetch(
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
            temperature: 0.9
          }
        })
      }
    );

    const result = await response.json();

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
        .join("");

    if (!generatedText) {
      return Response.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const server = JSON.parse(generatedText);

    if (
      typeof server.name !== "string" ||
      !Array.isArray(server.categories) ||
      !Array.isArray(server.roles)
    ) {
      throw new Error("Invalid server structure.");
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

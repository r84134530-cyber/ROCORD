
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

    if (prompt.length < 10 || prompt.length > 4000) {
      return Response.json(
        { error: "Prompt must contain between 10 and 4000 characters." },
        { status: 400 }
      );
    }

    const instructions = `
You are ROCORD AI, a Discord server structure generator.

Create a complete Discord server structure based on the user's request.

Server type: ${type}
Language: ${language}
Complexity: ${complexity}
User request: ${prompt}

Return ONLY valid JSON with this exact structure:
{
  "name": "Server name",
  "description": "Short description",
  "categories": [
    {
      "name": "Category name",
      "channels": [
        {
          "name": "channel-name",
          "type": "text",
          "description": "Channel purpose"
        }
      ]
    }
  ],
  "roles": [
    {
      "name": "Role name",
      "color": "#5865F2",
      "permissions": ["View Channels", "Send Messages"]
    }
  ]
}

Rules:
- Create realistic and useful categories and channels.
- Channel types can be text, voice, or announcement.
- Use the requested language.
- Create sensible roles and permissions.
- Do not create dangerous or abusive content.
- Return JSON only, without Markdown.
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
            temperature: 0.7
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return Response.json(
        { error: "Gemini API request failed.", details: result.error?.message || "Unknown API error" },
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

    return Response.json({ success: true, server });

  } catch (error) {
    return Response.json(
      { error: "Could not generate the server structure.", details: error.message },
      { status: 500 }
    );
  }
      }

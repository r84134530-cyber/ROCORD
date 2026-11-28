
const corsHeaders = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function respond(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });
}

function isValidWebhook(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      ["discord.com", "discordapp.com"].includes(url.hostname) &&
      url.port === "" &&
      /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/.test(url.pathname) &&
      url.search === "" &&
      url.hash === ""
    );
  } catch {
    return false;
  }
}

export async function onRequestPost({ request }) {
  // Acceptăm doar cereri de pe aceeași origine.
  const origin = request.headers.get("Origin");
  const ownOrigin = new URL(request.url).origin;

  if (origin && origin !== ownOrigin) {
    return respond({ error: "Origin nepermis." }, 403);
  }

  const contentType = request.headers.get("Content-Type") || "";

  if (!contentType.includes("application/json")) {
    return respond({ error: "Content-Type invalid." }, 415);
  }

  const length = Number(request.headers.get("Content-Length") || 0);

  if (length > 65000) {
    return respond({ error: "Mesajul este prea mare." }, 413);
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return respond({ error: "JSON invalid." }, 400);
  }

  const webhook = body?.webhook;
  const payload = body?.payload;

  if (typeof webhook !== "string" || !isValidWebhook(webhook)) {
    return respond({ error: "Webhook Discord invalid." }, 400);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return respond({ error: "Payload invalid." }, 400);
  }

  const content = typeof payload.content === "string"
    ? payload.content
    : "";

  const embeds = Array.isArray(payload.embeds)
    ? payload.embeds
    : [];

  if (content.length > 2000 || embeds.length > 10) {
    return respond({ error: "Limitele Discord au fost depășite." }, 400);
  }

  if (!content.trim() && embeds.length === 0) {
    return respond({ error: "Mesajul este gol." }, 400);
  }

  let totalEmbedText = 0;

  for (const embed of embeds) {
    if (!embed || typeof embed !== "object" || Array.isArray(embed)) {
      return respond({ error: "Embed invalid." }, 400);
    }

    const title = embed.title || "";
    const description = embed.description || "";
    const footer = embed.footer?.text || "";

    if (
      typeof title !== "string" ||
      typeof description !== "string" ||
      typeof footer !== "string" ||
      title.length > 256 ||
      description.length > 4096 ||
      footer.length > 2048
    ) {
      return respond({ error: "Un câmp embed este prea lung." }, 400);
    }

    totalEmbedText += title.length + description.length + footer.length;

    for (const field of embed.fields || []) {
      if (
        typeof field.name !== "string" ||
        typeof field.value !== "string" ||
        field.name.length > 256 ||
        field.value.length > 1024
      ) {
        return respond({ error: "Câmp embed invalid." }, 400);
      }

      totalEmbedText += field.name.length + field.value.length;
    }
  }

  if (totalEmbedText > 6000) {
    return respond({ error: "Textul total al embed-urilor depășește limita." }, 400);
  }

  const safePayload = {
    content,
    embeds,
    allowed_mentions: { parse: [] }
  };

  let discordResponse;

  try {
    discordResponse = await fetch(webhook + "?wait=true", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(safePayload),
      redirect: "manual"
    });
  } catch {
    return respond({ error: "Nu am putut contacta Discord." }, 502);
  }

  if (!discordResponse.ok) {
    return respond({
      error: `Discord a returnat eroarea ${discordResponse.status}. Verifică webhook-ul și mesajul.`
    }, 502);
  }

  return respond({
    success: true,
    message: "Mesaj trimis cu succes!"
  });
                                                             }


const webhookInput = document.getElementById("webhookUrl");
const contentInput = document.getElementById("messageContent");
const embedsContainer = document.getElementById("embedsContainer");
const previewContent = document.getElementById("previewContent");
const previewEmbeds = document.getElementById("previewEmbeds");
const jsonOutput = document.getElementById("jsonOutput");
const sendStatus = document.getElementById("sendStatus");

let embeds = [];
let nextId = 1;

function createEmbed() {
  if (embeds.length >= 10) {
    sendStatus.textContent = "Discord permite maximum 10 embeds într-un mesaj.";
    return;
  }

  const id = nextId++;

  embeds.push({
    id,
    title: "",
    description: "",
    color: "#7952e8",
    url: "",
    image: "",
    thumbnail: "",
    footer: ""
  });

  renderEditors();
  updatePreview();
}

function renderEditors() {
  embedsContainer.replaceChildren();

  embeds.forEach(embed => {
    const card = document.createElement("div");
    card.className = "embed-form";

    const heading = document.createElement("div");
    heading.className = "section-heading";

    const title = document.createElement("h3");
    title.textContent = `Embed #${embeds.indexOf(embed) + 1}`;

    const remove = document.createElement("button");
    remove.className = "remove-embed";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      embeds = embeds.filter(item => item.id !== embed.id);
      renderEditors();
      updatePreview();
    });

    heading.append(title, remove);
    card.append(heading);

    const fields = [
      ["title", "Title", "text"],
      ["url", "Title URL", "url"],
      ["description", "Description", "textarea"],
      ["image", "Image URL", "url"],
      ["thumbnail", "Thumbnail URL", "url"],
      ["footer", "Footer", "text"]
    ];

    fields.forEach(([key, label, type]) => {
      const fieldLabel = document.createElement("label");
      fieldLabel.textContent = label;
      const field = type === "textarea"
        ? document.createElement("textarea")
        : document.createElement("input");

      if (type !== "textarea") field.type = type;
      field.value = embed[key];
      field.placeholder = label;

      field.addEventListener("input", () => {
        embed[key] = field.value;
        updatePreview();
      });

      card.append(fieldLabel, field);
    });

    const colorLabel = document.createElement("label");
    colorLabel.textContent = "Embed Color";

    const color = document.createElement("input");
    color.type = "color";
    color.value = embed.color;

    color.addEventListener("input", () => {
      embed.color = color.value;
      updatePreview();
    });

    card.append(colorLabel, color);
    embedsContainer.append(card);
  });
}

function validDiscordUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ["discord.com", "discordapp.com"].includes(url.hostname) &&
      /^\/api\/webhooks\/\d+\/[^/]+\/?$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function validHttpUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function buildPayload() {
  const payload = {
    content: contentInput.value,
    allowed_mentions: { parse: [] },
    embeds: embeds.map(embed => {
      const result = {
        color: parseInt(embed.color.replace("#", ""), 16)
      };

      if (embed.title) result.title = embed.title;
      if (embed.description) result.description = embed.description;
      if (embed.url) result.url = embed.url;
      if (embed.image) result.image = { url: embed.image };
      if (embed.thumbnail) result.thumbnail = { url: embed.thumbnail };
      if (embed.footer) result.footer = { text: embed.footer };

      return result;
    })
  };

  return payload;
}

function updatePreview() {
  previewContent.textContent = contentInput.value;
  previewEmbeds.replaceChildren();

  embeds.forEach(embed => {
    const card = document.createElement("div");
    card.className = "preview-embed";
    card.style.borderLeftColor = embed.color;

    if (embed.thumbnail && validHttpUrl(embed.thumbnail)) {
      const thumbnail = document.createElement("img");
      thumbnail.className = "thumbnail";
      thumbnail.src = embed.thumbnail;
      thumbnail.alt = "";
      card.append(thumbnail);
    }

    if (embed.title) {
      const heading = document.createElement("h3");
      heading.textContent = embed.title;
      card.append(heading);
    }

    if (embed.description) {
      const description = document.createElement("p");
      description.textContent = embed.description;
      card.append(description);
    }

    if (embed.image && validHttpUrl(embed.image)) {
      const image = document.createElement("img");
      image.src = embed.image;
      image.alt = "";
      card.append(image);
    }

    if (embed.footer) {
      const footer = document.createElement("div");
      footer.className = "preview-footer";
      footer.textContent = embed.footer;
      card.append(footer);
    }

    previewEmbeds.append(card);
  });
}

document.getElementById("addEmbed").addEventListener("click", createEmbed);

contentInput.addEventListener("input", updatePreview);

document.getElementById("showJson").addEventListener("click", () => {
  jsonOutput.textContent = JSON.stringify(buildPayload(), null, 2);
  jsonOutput.hidden = !jsonOutput.hidden;
});

document.getElementById("resetStudio").addEventListener("click", () => {
  embeds = [];
  nextId = 1;
  webhookInput.value = "";
  contentInput.value = "";
  sendStatus.textContent = "";
  jsonOutput.hidden = true;
  renderEditors();
  updatePreview();
});

document.getElementById("sendWebhook").addEventListener("click", async () => {
  const webhook = webhookInput.value.trim();
  const payload = buildPayload();

  if (!validDiscordUrl(webhook)) {
    sendStatus.textContent = "Introdu un link webhook Discord valid.";
    return;
  }

  if (!payload.content.trim() && payload.embeds.length === 0) {
    sendStatus.textContent = "Adaugă un mesaj sau cel puțin un embed.";
    return;
  }

  if (payload.embeds.some(embed =>
    (embed.title && embed.title.length > 256) ||
    (embed.description && embed.description.length > 4096) ||
    (embed.footer && embed.footer.text.length > 2048)
  )) {
    sendStatus.textContent = "Unul dintre câmpuri depășește limita Discord.";
    return;
  }

  for (const embed of embeds) {
    if (![embed.url, embed.image, embed.thumbnail].every(validHttpUrl)) {
      sendStatus.textContent = "Verifică linkurile URL introduse.";
      return;
    }
  }

  sendStatus.textContent = "Se trimite...";
  const button = document.getElementById("sendWebhook");
  button.disabled = true;

  try {
    const response = await fetch("/api/webhook-send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ webhook, payload })
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Discord nu a acceptat mesajul.");
    }

    sendStatus.textContent = "Mesaj trimis cu succes! 🎉";
  } catch (error) {
    sendStatus.textContent = "Eroare: " + error.message;
  } finally {
    button.disabled = false;
  }
});

createEmbed();
       


const ids = [
  "author", "authorUrl", "authorIcon", "title", "titleUrl",
  "description", "thumbnail", "image", "footer", "footerIcon"
];

const get = id => document.getElementById(id);

let fields = [];

function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function updateEditor() {
  const color = get("color").value;
  get("hexColor").value = color;

  const data = {
    title: get("title").value,
    description: get("description").value,
    color: parseInt(color.slice(1), 16)
  };

  const author = get("author").value;
  const authorUrl = safeUrl(get("authorUrl").value);
  const authorIcon = safeUrl(get("authorIcon").value);

  if (author) {
    data.author = { name: author };
    if (authorUrl) data.author.url = authorUrl;
    if (authorIcon) data.author.icon_url = authorIcon;
  }

  const titleUrl = safeUrl(get("titleUrl").value);
  if (titleUrl && data.title) data.url = titleUrl;

  const thumbnail = safeUrl(get("thumbnail").value);
  if (thumbnail) data.thumbnail = { url: thumbnail };

  const image = safeUrl(get("image").value);
  if (image) data.image = { url: image };

  const footer = get("footer").value;
  const footerIcon = safeUrl(get("footerIcon").value);

  if (footer) {
    data.footer = { text: footer };
    if (footerIcon) data.footer.icon_url = footerIcon;
  }

  const validFields = fields
    .filter(f => f.name.trim() || f.value.trim())
    .map(f => ({
      name: f.name,
      value: f.value,
      inline: f.inline
    }))
    .filter(f => f.name.trim() && f.value.trim());

  if (validFields.length) data.fields = validFields;

  if (get("timestamp").checked) {
    data.timestamp = new Date().toISOString();
  }

  renderPreview(data, color);
  get("jsonOutput").textContent = JSON.stringify(
    { embeds: [data] }, null, 2
  );
}

function renderPreview(data, color) {
  get("embedPreview").style.borderLeftColor = color;

  get("previewAuthor").textContent =
    data.author?.name || "";

  get("previewTitle").textContent = data.title || "";
  get("previewDescription").textContent = data.description || "";

  const thumb = get("previewThumbnail");
  thumb.src = data.thumbnail?.url || "";
  thumb.style.display = data.thumbnail ? "block" : "none";

  const img = get("previewImage");
  img.src = data.image?.url || "";
  img.style.display = data.image ? "block" : "none";

  get("previewFields").innerHTML = "";

  (data.fields || []).forEach(field => {
    const div = document.createElement("div");
    div.className = "preview-field" + (field.inline ? "" : " full");

    const strong = document.createElement("strong");
    strong.textContent = field.name;

    const span = document.createElement("span");
    span.textContent = field.value;

    div.append(strong, span);
    get("previewFields").appendChild(div);
  });

  get("previewFooter").textContent =
    (data.footer?.text || "") +
    (data.timestamp ? " · " + new Date(data.timestamp).toLocaleString() : "");
}

function addField() {
  const id = Date.now() + Math.random();

  fields.push({
    id,
    name: "New field",
    value: "Field value",
    inline: false
  });

  renderFields();
  updateEditor();
}

function renderFields() {
  const container = get("fieldsContainer");
  container.replaceChildren();

  fields.forEach(field => {
    const wrapper = document.createElement("div");
    wrapper.className = "field-item";

    const name = document.createElement("input");
    name.placeholder = "Field name";
    name.value = field.name;

    const value = document.createElement("input");
    value.placeholder = "Field value";
    value.value = field.value;

    const inlineLabel = document.createElement("label");
    const inline = document.createElement("input");
    inline.type = "checkbox";
    inline.checked = field.inline;
    inline.addEventListener("change", () => {
      field.inline = inline.checked;
      updateEditor();
    });
    inlineLabel.append(inline, document.createTextNode(" Inline"));

    const remove = document.createElement("button");
    remove.textContent = "✕ Remove field";
    remove.type = "button";
    remove.addEventListener("click", () => {
      fields = fields.filter(f => f.id !== field.id);
      renderFields();
      updateEditor();
    });

    name.addEventListener("input", () => {
      field.name = name.value;
      updateEditor();
    });

    value.addEventListener("input", () => {
      field.value = value.value;
      updateEditor();
    });

    wrapper.append(name, value, inlineLabel, remove);
    container.appendChild(wrapper);
  });
}

ids.concat(["color", "hexColor", "timestamp"]).forEach(id => {
  get(id).addEventListener("input", updateEditor);
});

get("color").addEventListener("input", () => {
  get("hexColor").value = get("color").value;
});

get("hexColor").addEventListener("change", () => {
  if (/^#[0-9a-fA-F]{6}$/.test(get("hexColor").value)) {
    get("color").value = get("hexColor").value;
    updateEditor();
  }
});

get("addField").addEventListener("click", addField);

get("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(get("jsonOutput").textContent);
    get("copyBtn").textContent = "✓ Copied!";
    setTimeout(() => get("copyBtn").textContent = "Copy JSON", 1500);
  } catch {
    alert("Clipboard access is unavailable. Select and copy the JSON manually.");
  }
});

get("downloadBtn").addEventListener("click", () => {
  const blob = new Blob([get("jsonOutput").textContent], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "rocord-embed.json";
  link.click();
  URL.revokeObjectURL(url);
});

get("resetBtn").addEventListener("click", () => {
  ids.forEach(id => get(id).value = "");
  get("color").value = "#8b5cf6";
  get("timestamp").checked = false;
  fields = [];
  renderFields();
  updateEditor();
});

updateEditor();
      

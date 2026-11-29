
document.addEventListener("DOMContentLoaded", async () => {

  // ==========================================
  // 1. VERIFICARE CONECTARE ȘI SERVER DISCORD
  // ==========================================

  async function checkAccess() {
    try {
      const response = await fetch("/api/discord-session", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.connected) {
        sessionStorage.removeItem("rocord_selected_guild");
        sessionStorage.removeItem("rocord_selected_guild_name");

        window.location.replace("/pages/select-server.html");
        return false;
      }

      const selectedGuild = sessionStorage.getItem(
        "rocord_selected_guild"
      );

      if (!selectedGuild || !/^\d{17,20}$/.test(selectedGuild)) {
        sessionStorage.removeItem("rocord_selected_guild");
        sessionStorage.removeItem("rocord_selected_guild_name");

        window.location.replace("/pages/select-server.html");
        return false;
      }

      return true;

    } catch (error) {
      console.error("ROCORD access check:", error);
      window.location.replace("/pages/select-server.html");
      return false;
    }
  }

  const allowed = await checkAccess();

  if (!allowed) return;

  // ==========================================
  // 2. ELEMENTE HTML
  // ==========================================

  const $ = id => document.getElementById(id);

  const prompt = $("serverPrompt");
  const generate = $("generateServer");
  const preview = $("previewSection");
  const tree = $("structureTree");
  const rolesList = $("rolesList");
  const message = $("builderMessage");
  const buildButton = $("buildServer");

  if (
    !prompt ||
    !generate ||
    !preview ||
    !tree ||
    !rolesList ||
    !message ||
    !buildButton
  ) {
    console.error("ROCORD: One or more required HTML elements are missing.");
    return;
  }

  let selectedType = "gaming";
  let server = null;
  let originalServer = null;
  let isGenerating = false;
  let isBuilding = false;

  // ==========================================
  // 3. FUNCȚII GENERALE
  // ==========================================

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function showMessage(text) {
    message.textContent = text;
  }

  function getSelectedGuild() {
    const guildId = sessionStorage.getItem("rocord_selected_guild");

    if (!guildId || !/^\d{17,20}$/.test(guildId)) {
      return "";
    }

    return guildId;
  }

  function normalizeServer(data) {
    if (
      !data ||
      typeof data.name !== "string" ||
      !Array.isArray(data.categories) ||
      !Array.isArray(data.roles)
    ) {
      throw new Error("Gemini returned an invalid server structure.");
    }

    return {
      name: data.name.slice(0, 100),
      description: String(data.description || ""),
      language: $("serverLanguage")?.value || "ro",
      complexity: $("serverComplexity")?.value || "medium",
      prompt: prompt.value.trim(),

      categories: data.categories.slice(0, 30).map(category => ({
        name: String(category.name || "NEW CATEGORY").slice(0, 100),

        channels: (
          Array.isArray(category.channels)
            ? category.channels
            : []
        ).slice(0, 50).map(channel => {
          if (typeof channel === "string") {
            return {
              name: channel.slice(0, 100),
              type: "text",
              description: ""
            };
          }

          const allowedTypes = ["text", "voice", "announcement"];

          return {
            name: String(channel.name || "new-channel").slice(0, 100),
            type: allowedTypes.includes(channel.type)
              ? channel.type
              : "text",
            description: String(channel.description || "").slice(0, 300)
          };
        })
      })),

      roles: data.roles.slice(0, 30).map(role => {
        if (typeof role === "string") {
          return {
            name: role.slice(0, 100),
            color: "#5865F2",
            permissions: []
          };
        }

        return {
          name: String(role.name || "New Role").slice(0, 100),
          color: /^#[0-9A-Fa-f]{6}$/.test(role.color)
            ? role.color
            : "#5865F2",
          permissions: Array.isArray(role.permissions)
            ? role.permissions.slice(0, 30).map(p => String(p).slice(0, 100))
            : []
        };
      })
    };
  }

  // ==========================================
  // 4. PROMPT COUNTER
  // ==========================================

  const promptCounter = $("promptCounter");
  const clearPrompt = $("clearPrompt");

  if (promptCounter) {
    promptCounter.textContent = `${prompt.value.length} / 2000 characters`;
  }

  prompt.addEventListener("input", () => {
    if (promptCounter) {
      promptCounter.textContent =
        `${prompt.value.length} / 2000 characters`;
    }
  });

  if (clearPrompt) {
    clearPrompt.addEventListener("click", () => {
      prompt.value = "";

      if (promptCounter) {
        promptCounter.textContent = "0 / 2000 characters";
      }

      showMessage("Prompt cleared.");
    });
  }

  // ==========================================
  // 5. SELECTARE TIP SERVER
  // ==========================================

  document.querySelectorAll(".type-card").forEach(button => {
    button.addEventListener("click", () => {
      selectedType = button.dataset.type;

      document.querySelectorAll(".type-card").forEach(card => {
        card.classList.toggle("active", card === button);
      });
    });
  });

  // ==========================================
  // 6. GENERARE AI
  // ==========================================

  async function generateWithAI() {
    if (isGenerating || isBuilding) return;

    const userPrompt = prompt.value.trim();

    if (userPrompt.length < 10) {
      showMessage("Describe your server using at least 10 characters.");
      prompt.focus();
      return;
    }

    if (userPrompt.length > 2000) {
      showMessage("Your prompt is too long.");
      return;
    }

    isGenerating = true;
    generate.disabled = true;
    generate.textContent = "GENERATING...";

    showMessage("ROCORD AI is designing your Discord server...");

    try {
      const response = await fetch("/api/ai-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({
          prompt: userPrompt,
          type: selectedType,
          language: $("serverLanguage")?.value || "ro",
          complexity: $("serverComplexity")?.value || "medium"
        })
      });

      const responseText = await response.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Server response is not JSON. HTTP ${response.status}. Response: ${responseText.slice(0, 250)}`
        );
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.details || result.error || "AI generation failed."
        );
      }

      server = normalizeServer(result.server);
      originalServer = clone(server);

      renderPreview();

      showMessage(
        "Your server structure was successfully generated by ROCORD AI!"
      );

    } catch (error) {
      console.error("ROCORD AI error:", error);
      showMessage("Generation failed: " + error.message);

    } finally {
      isGenerating = false;
      generate.disabled = false;
      generate.textContent = "GENERATE SERVER";
    }
  }

  // ==========================================
  // 7. AFIȘARE CATEGORII ȘI CANALE
  // ==========================================

  function renderTree() {
    tree.replaceChildren();

    server.categories.forEach((category, index) => {
      const wrapper = document.createElement("div");
      wrapper.className = "category-item";

      const top = document.createElement("div");
      top.className = "category-top";

      const name = document.createElement("input");
      name.value = category.name;
      name.setAttribute("aria-label", "Category name");

      name.addEventListener("input", () => {
        category.name = name.value;
      });

      const remove = document.createElement("button");
      remove.className = "small-delete";
      remove.textContent = "×";
      remove.type = "button";

      remove.addEventListener("click", () => {
        server.categories.splice(index, 1);
        renderTree();
      });

      top.append(name, remove);

      const channels = document.createElement("div");
      channels.className = "channel-list";

      category.channels.forEach((channel, channelIndex) => {
        const row = document.createElement("div");
        row.className = "channel-row";

        const icon = document.createElement("span");
        icon.textContent =
          channel.type === "voice" ? "🔊" :
          channel.type === "announcement" ? "📢" : "#";

        const input = document.createElement("input");
        input.value = channel.name;
        input.setAttribute("aria-label", "Channel name");

        input.addEventListener("input", () => {
          channel.name = input.value;
        });

        const type = document.createElement("select");

        [
          ["text", "Text"],
          ["voice", "Voice"],
          ["announcement", "Announcement"]
        ].forEach(([value, label]) => {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          type.append(option);
        });

        type.value = channel.type;

        type.addEventListener("change", () => {
          channel.type = type.value;
          icon.textContent =
            channel.type === "voice" ? "🔊" :
            channel.type === "announcement" ? "📢" : "#";
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "small-delete";
        deleteButton.textContent = "×";
        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => {
          category.channels.splice(channelIndex, 1);
          renderTree();
        });

        row.append(icon, input, type, deleteButton);
        channels.append(row);
      });

      const addChannel = document.createElement("button");
      addChannel.className = "add-channel";
      addChannel.textContent = "+ Add channel";
      addChannel.type = "button";

      addChannel.addEventListener("click", () => {
        category.channels.push({
          name: "new-channel",
          type: "text",
          description: ""
        });

        renderTree();
      });

      wrapper.append(top, channels, addChannel);
      tree.append(wrapper);
    });
  }

  // ==========================================
  // 8. AFIȘARE ROLURI
  // ==========================================

  function renderRoles() {
    rolesList.replaceChildren();

    server.roles.forEach((role, index) => {
      const row = document.createElement("div");
      row.className = "role-row";

      const color = document.createElement("input");
      color.type = "color";
      color.value = role.color || "#5865F2";
      color.setAttribute("aria-label", "Role color");

      color.addEventListener("input", () => {
        role.color = color.value;
      });

      const input = document.createElement("input");
      input.value = role.name;
      input.setAttribute("aria-label", "Role name");

      input.addEventListener("input", () => {
        role.name = input.value;
      });

      const remove = document.createElement("button");
      remove.className = "small-delete";
      remove.textContent = "×";
      remove.type = "button";

      remove.addEventListener("click", () => {
        server.roles.splice(index, 1);
        renderRoles();
      });

      row.append(color, input, remove);
      rolesList.append(row);
    });
  }

  function renderPreview() {
    renderTree();
    renderRoles();

    preview.hidden = false;

    preview.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  // ==========================================
  // 9. CONSTRUIRE SERVER DISCORD
  // ==========================================

  async function buildDiscordServer() {
    if (isBuilding || isGenerating) return;

    if (!server) {
      showMessage("Generate a server structure first.");
      return;
    }

    const guildId = getSelectedGuild();

    if (!guildId) {
      sessionStorage.removeItem("rocord_selected_guild");
      sessionStorage.removeItem("rocord_selected_guild_name");

      window.location.replace("/pages/select-server.html");
      return;
    }

    const totalChannels = server.categories.reduce(
      (total, category) => total + category.channels.length,
      0
    );

    if (
      server.categories.length > 30 ||
      server.roles.length > 30 ||
      totalChannels > 100
    ) {
      showMessage("Your structure exceeds ROCORD's limits.");
      return;
    }

    const confirmed = window.confirm(
      "ROCORD will now create the categories, channels and roles in your selected Discord server. Continue?"
    );

    if (!confirmed) return;

    isBuilding = true;
    buildButton.disabled = true;
    buildButton.textContent = "BUILDING SERVER...";

    showMessage(
      "ROCORD is verifying your Discord permissions..."
    );

    try {
      const payload = {
        guild_id: guildId,

        server: {
          name: server.name,
          description: server.description,

          categories: server.categories.map(category => ({
            name: category.name.trim(),
            channels: category.channels.map(channel => ({
              name: channel.name.trim(),
              type: channel.type === "voice" ? "voice" : "text",
              description: channel.description || ""
            }))
          })),

          roles: server.roles.map(role => ({
            name: role.name.trim(),
            color: role.color,
            permissions: []
          }))
        }
      };

      showMessage(
        "ROCORD is creating your Discord categories, channels and roles. Please wait..."
      );

      const response = await fetch("/api/build-server", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });

      const responseText = await response.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Server response is not JSON. HTTP ${response.status}. Response: ${responseText.slice(0, 250)}`
        );
      }

      if (!response.ok || !result.success) {
        if (result.partial) {
          showMessage(
            "Partial construction: " +
            (result.error || "Some items may already have been created.") +
            " Created: " +
            JSON.stringify(result.created || {})
          );
        } else {
          throw new Error(
            result.error || "Discord server construction failed."
          );
        }

        return;
      }

      showMessage(
        "SUCCESS! " +
        result.guild.name +
        " was updated. Created: " +
        result.created.categories +
        " categories, " +
        result.created.channels +
        " channels and " +
        result.created.roles +
        " roles."
      );

    } catch (error) {
      console.error("ROCORD build error:", error);

      showMessage(
        "Build failed: " + error.message
      );

    } finally {
      isBuilding = false;
      buildButton.disabled = false;
      buildButton.textContent = "BUILD MY SERVER";
    }
  }

  // ==========================================
  // 10. BUTOANE SUPLIMENTARE
  // ==========================================

  generate.addEventListener("click", generateWithAI);

  const addCategory = $("addCategory");
  if (addCategory) {
    addCategory.addEventListener("click", () => {
      if (!server) return;

      server.categories.push({
        name: "NEW CATEGORY",
        channels: [{
          name: "new-channel",
          type: "text",
          description: ""
        }]
      });

      renderTree();
    });
  }

  const addRole = $("addRole");
  if (addRole) {
    addRole.addEventListener("click", () => {
      if (!server) return;

      server.roles.push({
        name: "New Role",
        color: "#5865F2",
        permissions: []
      });

      renderRoles();
    });
  }

  const resetPreview = $("resetPreview");
  if (resetPreview) {
    resetPreview.addEventListener("click", () => {
      if (!originalServer) return;

      server = clone(originalServer);
      renderPreview();

      showMessage(
        "Preview restored to the original AI-generated structure."
      );
    });
  }

  const downloadStructure = $("downloadStructure");
  if (downloadStructure) {
    downloadStructure.addEventListener("click", () => {
      if (!server) return;

      const blob = new Blob(
        [JSON.stringify(server, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "rocord-server-structure.json";
      link.click();

      URL.revokeObjectURL(url);

      showMessage("JSON structure downloaded.");
    });
  }

  buildButton.addEventListener("click", buildDiscordServer);

});


document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  const prompt = $("serverPrompt");
  const generate = $("generateServer");
  const preview = $("previewSection");
  const tree = $("structureTree");
  const rolesList = $("rolesList");
  const message = $("builderMessage");

  let selectedType = "gaming";
  let server = null;

  const examples = {
    gaming: {
      categories: [
        { name: "📌 INFORMATION", channels: ["📢・announcements", "📜・rules", "🎭・roles"] },
        { name: "💬 COMMUNITY", channels: ["💬・general", "📸・media", "🤖・bot-commands"] },
        { name: "🎮 GAMING", channels: ["🎮・looking-for-group", "🏆・highlights"] },
        { name: "🔊 VOICE CHANNELS", channels: ["🔊・General Voice", "🎮・Gaming Room"] },
        { name: "🛡️ STAFF", channels: ["🔒・staff-chat", "📋・staff-logs"] }
      ],
      roles: ["👑 Owner", "🛡️ Administrator", "🔧 Moderator", "⭐ VIP", "👤 Member"]
    },
    community: {
      categories: [
        { name: "📌 INFORMATION", channels: ["📢・announcements", "📜・rules"] },
        { name: "🌐 COMMUNITY", channels: ["💬・general", "👋・introductions", "📸・media"] },
        { name: "🔊 VOICE", channels: ["🔊・General", "🎵・Music"] },
        { name: "🛡️ STAFF", channels: ["🔒・staff-chat"] }
      ],
      roles: ["👑 Owner", "🛡️ Admin", "🔧 Moderator", "👤 Member"]
    },
    roleplay: {
      categories: [
        { name: "📌 INFORMAȚII", channels: ["📢・anunțuri", "📜・regulament", "📋・informații"] },
        { name: "🏙️ COMUNITATE", channels: ["💬・discuții", "📸・poze", "🤝・parteneriate"] },
        { name: "🚔 ROLEPLAY", channels: ["📝・cereri", "📁・documente", "📢・ședințe"] },
        { name: "🔊 VOICE", channels: ["🔊・General", "🎙️・Ședințe"] },
        { name: "🛡️ STAFF", channels: ["🔒・staff-chat", "📋・staff-logs"] }
      ],
      roles: ["👑 Fondator", "🛡️ Administrator", "🔧 Moderator", "🚔 Membru", "👤 Vizitator"]
    },
    business: {
      categories: [
        { name: "📌 COMPANY", channels: ["📢・announcements", "📜・policies"] },
        { name: "💼 WORKSPACE", channels: ["💬・general", "📊・projects", "📁・resources"] },
        { name: "🔊 MEETINGS", channels: ["🎙️・Meetings", "🔊・Team Voice"] },
        { name: "🔒 MANAGEMENT", channels: ["🔒・management", "📋・reports"] }
      ],
      roles: ["👑 CEO", "💼 Manager", "🛠️ Team Lead", "👤 Employee"]
    },
    support: {
      categories: [
        { name: "📌 INFORMATION", channels: ["📢・announcements", "📜・rules", "❓・faq"] },
        { name: "🎫 SUPPORT", channels: ["🎫・create-ticket", "💬・general-support"] },
        { name: "🔊 VOICE SUPPORT", channels: ["🔊・Support Room"] },
        { name: "🛡️ STAFF", channels: ["🔒・staff-chat", "📋・ticket-logs"] }
      ],
      roles: ["👑 Owner", "🛡️ Administrator", "🎫 Support Team", "👤 Member"]
    },
    custom: {
      categories: [
        { name: "📌 INFORMATION", channels: ["📢・announcements", "📜・rules"] },
        { name: "💬 COMMUNITY", channels: ["💬・general"] },
        { name: "🛡️ STAFF", channels: ["🔒・staff-chat"] }
      ],
      roles: ["👑 Owner", "🛡️ Administrator", "👤 Member"]
    }
  };

  function showMessage(text) {
    message.textContent = text;
  }

  $("promptCounter").textContent = "0 / 2000 characters";

  prompt.addEventListener("input", () => {
    $("promptCounter").textContent = `${prompt.value.length} / 2000 characters`;
  });

  $("clearPrompt").addEventListener("click", () => {
    prompt.value = "";
    $("promptCounter").textContent = "0 / 2000 characters";
    showMessage("Prompt cleared.");
  });

  document.querySelectorAll(".type-card").forEach(button => {
    button.addEventListener("click", () => {
      selectedType = button.dataset.type;

      document.querySelectorAll(".type-card").forEach(card => {
        card.classList.toggle("active", card === button);
      });
    });
  });

  function createServer() {
    const template = examples[selectedType];

    return {
      name: selectedType.toUpperCase() + " SERVER",
      language: $("serverLanguage").value,
      complexity: $("serverComplexity").value,
      prompt: prompt.value.trim(),
      categories: JSON.parse(JSON.stringify(template.categories)),
      roles: [...template.roles]
    };
  }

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
        icon.textContent = "#";

        const input = document.createElement("input");
        input.value = channel;
        input.setAttribute("aria-label", "Channel name");
        input.addEventListener("input", () => {
          category.channels[channelIndex] = input.value;
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "small-delete";
        deleteButton.textContent = "×";
        deleteButton.type = "button";
        deleteButton.addEventListener("click", () => {
          category.channels.splice(channelIndex, 1);
          renderTree();
        });

        row.append(icon, input, deleteButton);
        channels.append(row);
      });

      const addChannel = document.createElement("button");
      addChannel.className = "add-channel";
      addChannel.textContent = "+ Add channel";
      addChannel.type = "button";
      addChannel.addEventListener("click", () => {
        category.channels.push("new-channel");
        renderTree();
      });

      wrapper.append(top, channels, addChannel);
      tree.append(wrapper);
    });
  }

  function renderRoles() {
    rolesList.replaceChildren();

    server.roles.forEach((role, index) => {
      const row = document.createElement("div");
      row.className = "role-row";

      const input = document.createElement("input");
      input.value = role;
      input.setAttribute("aria-label", "Role name");
      input.addEventListener("input", () => {
        server.roles[index] = input.value;
      });

      const remove = document.createElement("button");
      remove.className = "small-delete";
      remove.textContent = "×";
      remove.type = "button";
      remove.addEventListener("click", () => {
        server.roles.splice(index, 1);
        renderRoles();
      });

      row.append(input, remove);
      rolesList.append(row);
    });
  }

  function renderPreview() {
    renderTree();
    renderRoles();
    preview.hidden = false;
    preview.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  generate.addEventListener("click", () => {
    if (prompt.value.trim().length < 10) {
      showMessage("Please describe your server in at least 10 characters.");
      prompt.focus();
      return;
    }

    if (prompt.value.length > 2000) {
      showMessage("Your prompt is too long.");
      return;
    }

    server = createServer();
    renderPreview();
    showMessage("Demo structure generated. Real AI generation will be connected in the next stage.");
  });

  $("addCategory").addEventListener("click", () => {
    if (!server) return;
    server.categories.push({
      name: "NEW CATEGORY",
      channels: ["new-channel"]
    });
    renderTree();
  });

  $("addRole").addEventListener("click", () => {
    if (!server) return;
    server.roles.push("New Role");
    renderRoles();
  });

  $("resetPreview").addEventListener("click", () => {
    if (!server) return;
    server = createServer();
    renderPreview();
    showMessage("Preview reset.");
  });

  $("downloadStructure").addEventListener("click", () => {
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

  $("buildServer").addEventListener("click", () => {
    showMessage("Real Discord building is not connected yet. We will implement secure bot authorization and server-side execution in the next stage.");
  });
});
                          


document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("serverGrid");
  const status = document.getElementById("serverStatus");
  const search = document.getElementById("serverSearch");
  const count = document.getElementById("serverCount");
  const empty = document.getElementById("emptyState");

  let servers = [];

  function showStatus(message, isError = false) {
    status.hidden = false;
    status.classList.toggle("error", isError);
    status.replaceChildren();

    if (!isError) {
      const spinner = document.createElement("span");
      spinner.className = "loading-spinner";
      status.appendChild(spinner);
    }

    status.appendChild(document.createTextNode(message));
  }

  function showLogin() {
    grid.replaceChildren();
    empty.hidden = true;
    count.textContent = "Neconectat";

    status.hidden = false;
    status.classList.add("error");
    status.replaceChildren();

    const message = document.createElement("p");
    message.textContent =
      "Pentru a continua, trebuie să conectezi contul tău Discord.";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "select-server-btn";
    button.textContent = "Conectează-te cu Discord";

    button.addEventListener("click", () => {
      button.disabled = true;
      button.textContent = "Se conectează...";
      window.location.href = "/api/discord-login";
    });

    status.append(message, button);
  }

  function createCheck(label, valid) {
    const item = document.createElement("span");
    item.className = `check-item ${valid ? "ok" : "bad"}`;
    item.textContent = `${valid ? "✓" : "✕"} ${label}`;
    return item;
  }

  function createServerCard(server) {
    const card = document.createElement("article");
    card.className = "server-card";

    const top = document.createElement("div");
    top.className = "server-card-top";

    const avatar = document.createElement("div");
    avatar.className = "server-avatar";

    if (server.icon) {
      const image = document.createElement("img");
      image.alt = "";
      image.src =
        `https://cdn.discordapp.com/icons/${encodeURIComponent(server.id)}/${encodeURIComponent(server.icon)}.png?size=128`;

      image.onerror = () => {
        image.remove();
        avatar.textContent = server.name.charAt(0).toUpperCase();
      };

      avatar.appendChild(image);
    } else {
      avatar.textContent = server.name.charAt(0).toUpperCase();
    }

    const info = document.createElement("div");
    info.className = "server-info";

    const name = document.createElement("h3");
    name.textContent = server.name;

    const subtitle = document.createElement("p");
    subtitle.textContent = "Server Discord";

    info.append(name, subtitle);

    const badge = document.createElement("span");
    badge.className = `server-badge ${server.ready ? "ready" : "not-ready"}`;
    badge.textContent = server.ready ? "● PREGĂTIT" : "● NEPREGĂTIT";

    top.append(avatar, info, badge);

    const checks = document.createElement("div");
    checks.className = "server-checks";

    checks.append(
      createCheck("Administrare", server.canManageGuild),
      createCheck("Bot instalat", server.botInstalled),
      createCheck("Canale", server.botCanManageChannels),
      createCheck("Roluri", server.botCanManageRoles)
    );

    const button = document.createElement("button");
    button.className = "select-server-btn";
    button.type = "button";
    button.disabled = !server.ready;
    button.textContent = server.ready
      ? "Selectează serverul →"
      : "Server indisponibil";

    button.addEventListener("click", () => {
      if (!server.ready) return;

      sessionStorage.setItem("rocord_selected_guild", server.id);
      sessionStorage.setItem("rocord_selected_guild_name", server.name);

      window.location.href =
        `/pages/ai-server-builder.html?guild_id=${encodeURIComponent(server.id)}`;
    });

    card.append(top, checks, button);

    return card;
  }

  function renderServers() {
    const query = search.value.trim().toLocaleLowerCase("ro");

    const filtered = servers.filter(server =>
      server.name.toLocaleLowerCase("ro").includes(query)
    );

    grid.replaceChildren();

    filtered.forEach(server => {
      grid.appendChild(createServerCard(server));
    });

    count.textContent =
      `${filtered.length} ${filtered.length === 1 ? "server" : "servere"}`;

    empty.hidden = filtered.length !== 0;
  }

  async function loadServers() {
    showStatus("Se verifică serverele Discord...");

    try {
      const response = await fetch("/api/discord-guilds", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401 || data?.connected === false) {
        showLogin();
        return;
      }

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Nu am putut încărca serverele.");
      }

      if (!Array.isArray(data.guilds)) {
        throw new Error("Răspuns invalid de la server.");
      }

      servers = data.guilds;

      status.hidden = true;
      status.classList.remove("error");
      renderServers();

      if (servers.length === 0) {
        showStatus(
          "Nu am găsit servere administrabile. Verifică permisiunile contului Discord.",
          true
        );
      }

    } catch (error) {
      console.error("ROCORD server loading error:", error);

      grid.replaceChildren();
      count.textContent = "Eroare";

      showStatus(
        "Nu am putut încărca serverele. Reîncarcă pagina și încearcă din nou.",
        true
      );
    }
  }

  search.addEventListener("input", renderServers);

  loadServers();
});

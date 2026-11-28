
document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  const search = $("symbolSearch");
  const grid = $("symbolsGrid");
  const count = $("symbolCount");
  const title = $("categoryTitle");
  const empty = $("emptyState");
  const status = $("symbolStatus");
  const selected = $("selectedSymbols");
  const customText = $("customText");

  if (!search || !grid || !selected) {
    console.error("ROCORD Secret Symbols: Elemente HTML lipsă.");
    return;
  }

  const symbols = [
    ["❖","Diamond","decorative","diamond"],
    ["◆","Black Diamond","decorative","diamond"],
    ["◇","White Diamond","decorative","diamond"],
    ["✦","Four Point Star","decorative","star"],
    ["✧","Sparkle","decorative","star"],
    ["★","Star","decorative","star"],
    ["☆","Outline Star","decorative","star"],
    ["✪","Star Circle","decorative","star"],
    ["✿","Flower","decorative","flower"],
    ["♡","Heart","decorative","heart"],
    ["♥","Black Heart","decorative","heart"],
    ["☾","Moon","decorative","moon"],
    ["☀","Sun","decorative","sun"],
    ["⚜","Fleur de Lis","staff","staff"],
    ["⚖","Justice","staff","justice"],
    ["🛡","Shield","staff","security"],
    ["👑","Crown","staff","owner"],
    ["⭐","Staff Star","staff","staff"],
    ["#","Channel Hash","channel","channel"],
    ["▸","Channel Arrow","channel","arrow"],
    ["⌗","Channel Symbol","channel","channel"],
    ["✉","Mail","channel","mail"],
    ["📢","Announcements","channel","announcement"],
    ["💬","Chat","channel","chat"],
    ["🎫","Tickets","channel","ticket"],
    ["📜","Rules","channel","rules"],
    ["🔊","Voice","channel","voice"],
    ["━━","Heavy Divider","category","divider"],
    ["▬▬","Double Divider","category","divider"],
    ["──","Light Divider","category","divider"],
    ["┏","Corner Top Left","category","corner"],
    ["┗","Corner Bottom Left","category","corner"],
    ["┃","Vertical Line","category","line"],
    ["『","Japanese Bracket","category","bracket"],
    ["』","Japanese Bracket End","category","bracket"],
    ["→","Right Arrow","arrows","right"],
    ["←","Left Arrow","arrows","left"],
    ["↑","Up Arrow","arrows","up"],
    ["↓","Down Arrow","arrows","down"],
    ["➜","Bold Arrow","arrows","right"],
    ["➤","Triangle Arrow","arrows","right"],
    ["↗","Up Right","arrows","diagonal"],
    ["↔","Horizontal","arrows","both"],
    ["⚔","Crossed Swords","gaming","swords"],
    ["♟","Pawn","gaming","chess"],
    ["🎮","Controller","gaming","game"],
    ["🏆","Trophy","gaming","winner"],
    ["🎯","Target","gaming","target"],
    ["⚡","Lightning","gaming","energy"],
    ["🔥","Fire","gaming","fire"],
    ["💎","Gem","gaming","diamond"],
    ["🚀","Rocket","gaming","rocket"],
    ["☠","Skull","gaming","skull"]
  ];

  let category = "all";
  const favorites = new Set();
  let combination = [];

  const names = {
    all: "All Symbols",
    channel: "Channels",
    category: "Categories",
    staff: "Staff",
    decorative: "Decorative",
    arrows: "Arrows",
    gaming: "Gaming",
    favorites: "Favorites"
  };

  function notify(message) {
    if (status) status.textContent = message;
  }

  async function copy(text) {
    if (!text) {
      notify("Nu există nimic de copiat.");
      return;
    }

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();

        const success = document.execCommand("copy");
        area.remove();

        if (!success) throw new Error("Copy failed");
      }

      notify("Copiat cu succes! ✓");
    } catch (error) {
      notify("Copierea automată nu a funcționat. Selectează textul din Composer.");
    }
  }

  function getFiltered() {
    const query = search.value.toLowerCase().trim();

    return symbols.filter(item => {
      const categoryMatch =
        category === "all" ||
        item[2] === category ||
        (category === "favorites" && favorites.has(item[0]));

      const searchMatch =
        !query ||
        item[1].toLowerCase().includes(query) ||
        item[3].toLowerCase().includes(query) ||
        item[0].includes(query);

      return categoryMatch && searchMatch;
    });
  }

  function renderCombination() {
    selected.replaceChildren();

    if (combination.length === 0) {
      const placeholder = document.createElement("span");
      placeholder.className = "composer-placeholder";
      placeholder.textContent = "Simbolurile selectate vor apărea aici...";
      selected.appendChild(placeholder);
      return;
    }

    const output = document.createElement("span");
    output.textContent = combination.join(" ");
    selected.appendChild(output);
  }

  function render() {
    const filtered = getFiltered();
    grid.replaceChildren();

    filtered.forEach(item => {
      const [character, name] = item;

      const card = document.createElement("div");
      card.className = "symbol-card";

      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = "favorite-btn";
      favorite.textContent = favorites.has(character) ? "★" : "☆";
      favorite.classList.toggle("active", favorites.has(character));

      favorite.addEventListener("click", event => {
        event.stopPropagation();

        if (favorites.has(character)) {
          favorites.delete(character);
        } else {
          favorites.add(character);
        }

        render();
        notify("Favorite actualizate.");
      });

      const symbol = document.createElement("span");
      symbol.className = "symbol-character";
      symbol.textContent = character;

      const label = document.createElement("span");
      label.className = "symbol-name";
      label.textContent = name;

      card.append(favorite, symbol, label);

      card.addEventListener("click", () => {
        combination.push(character);
        renderCombination();
        copy(character);
      });

      grid.appendChild(card);
    });

    if (count) count.textContent = filtered.length + " simboluri disponibile";
    if (title) title.textContent = names[category];
    if (empty) empty.hidden = filtered.length > 0;
  }

  document.querySelectorAll(".category-btn").forEach(button => {
    button.addEventListener("click", () => {
      category = button.dataset.category;

      document.querySelectorAll(".category-btn").forEach(btn => {
        btn.classList.toggle("active", btn === button);
      });

      render();
    });
  });

  search.addEventListener("input", render);

  $("clearSearch")?.addEventListener("click", () => {
    search.value = "";
    category = "all";

    document.querySelectorAll(".category-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.category === "all");
    });

    render();
    notify("Căutarea a fost resetată.");
  });

  $("copyCollection")?.addEventListener("click", () => {
    copy(getFiltered().map(item => item[0]).join(" "));
  });

  $("copyCombination")?.addEventListener("click", () => {
    const extra = customText?.value.trim() || "";
    const result = [combination.join(" "), extra].filter(Boolean).join(" ");
    copy(result);
  });

  $("clearCombination")?.addEventListener("click", () => {
    combination = [];
    if (customText) customText.value = "";
    renderCombination();
    notify("Combinație resetată.");
  });

  render();
  renderCombination();
});
     

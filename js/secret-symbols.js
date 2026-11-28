
const symbolSearch = document.getElementById("symbolSearch");
const symbolsGrid = document.getElementById("symbolsGrid");
const symbolCount = document.getElementById("symbolCount");
const categoryTitle = document.getElementById("categoryTitle");
const emptyState = document.getElementById("emptyState");
const symbolStatus = document.getElementById("symbolStatus");
const selectedSymbols = document.getElementById("selectedSymbols");
const customText = document.getElementById("customText");

const symbols = [
  ["❖", "Diamond", "decorative", "diamond"],
  ["◆", "Black Diamond", "decorative", "diamond"],
  ["◇", "White Diamond", "decorative", "diamond"],
  ["✦", "Four Point Star", "decorative", "star"],
  ["✧", "Sparkle", "decorative", "star"],
  ["★", "Star", "decorative", "star"],
  ["☆", "Outline Star", "decorative", "star"],
  ["✪", "Star Circle", "decorative", "star"],
  ["✿", "Flower", "decorative", "flower"],
  ["❀", "Flower Outline", "decorative", "flower"],
  ["♡", "Heart", "decorative", "heart"],
  ["♥", "Black Heart", "decorative", "heart"],
  ["☾", "Moon", "decorative", "moon"],
  ["☀", "Sun", "decorative", "sun"],
  ["☁", "Cloud", "decorative", "cloud"],
  ["♛", "Queen", "decorative", "chess"],
  ["♚", "King", "decorative", "chess"],

  ["#", "Channel Hash", "channel", "channel"],
  ["▸", "Channel Arrow", "channel", "channel arrow"],
  ["▹", "Outline Arrow", "channel", "channel arrow"],
  ["⌗", "Channel Symbol", "channel", "channel"],
  ["✉", "Mail", "channel", "mail"],
  ["📢", "Announcements", "channel", "announcement"],
  ["💬", "Chat", "channel", "chat"],
  ["🎫", "Tickets", "channel", "ticket"],
  ["📜", "Rules", "channel", "rules"],
  ["📌", "Pinned", "channel", "pin"],
  ["🔊", "Voice", "channel", "voice"],
  ["🎙", "Stage", "channel", "stage"],

  ["━━", "Heavy Divider", "category", "divider"],
  ["▬▬", "Double Divider", "category", "divider"],
  ["──", "Light Divider", "category", "divider"],
  ["┏", "Corner Top Left", "category", "corner"],
  ["┗", "Corner Bottom Left", "category", "corner"],
  ["┃", "Vertical Line", "category", "line"],
  ["╭", "Round Corner", "category", "corner"],
  ["╰", "Round Corner Bottom", "category", "corner"],
  ["『", "Japanese Bracket", "category", "bracket"],
  ["』", "Japanese Bracket End", "category", "bracket"],
  ["【", "Wide Bracket", "category", "bracket"],
  ["】", "Wide Bracket End", "category", "bracket"],

  ["♜", "Rook", "staff", "chess staff"],
  ["♞", "Knight", "staff", "chess staff"],
  ["⚜", "Fleur de Lis", "staff", "staff"],
  ["⚖", "Justice", "staff", "justice"],
  ["🛡", "Shield", "staff", "security"],
  ["🔰", "Beginner", "staff", "staff"],
  ["👑", "Crown", "staff", "owner"],
  ["⭐", "Staff Star", "staff", "staff"],

  ["→", "Right Arrow", "arrows", "right"],
  ["←", "Left Arrow", "arrows", "left"],
  ["↑", "Up Arrow", "arrows", "up"],
  ["↓", "Down Arrow", "arrows", "down"],
  ["➜", "Bold Arrow", "arrows", "right"],
  ["➤", "Triangle Arrow", "arrows", "right"],
  ["↗", "Up Right", "arrows", "diagonal"],
  ["↘", "Down Right", "arrows", "diagonal"],
  ["↔", "Horizontal", "arrows", "both"],
  ["⇧", "Up Double", "arrows", "up"],
  ["⇩", "Down Double", "arrows", "down"],

  ["⚔", "Crossed Swords", "gaming", "swords"],
  ["♟", "Pawn", "gaming", "chess"],
  ["🎮", "Controller", "gaming", "game"],
  ["🏆", "Trophy", "gaming", "winner"],
  ["🎯", "Target", "gaming", "target"],
  ["⚡", "Lightning", "gaming", "energy"],
  ["🔥", "Fire", "gaming", "fire"],
  ["💎", "Gem", "gaming", "diamond"],
  ["🚀", "Rocket", "gaming", "rocket"],
  ["☠", "Skull", "gaming", "skull"]
];

let activeCategory = "all";
let favorites = new Set();
let combination = [];

function getCategoryName(category) {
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

  return names[category] || "All Symbols";
}

function renderSymbols() {
  const query = symbolSearch.value.toLowerCase().trim();

  const filtered = symbols.filter(item => {
    const matchesCategory =
      activeCategory === "all" ||
      item[2] === activeCategory ||
      (activeCategory === "favorites" && favorites.has(item[0]));

    const matchesSearch =
      !query ||
      item[1].toLowerCase().includes(query) ||
      item[3].toLowerCase().includes(query) ||
      item[0].includes(query);

    return matchesCategory && matchesSearch;
  });

  symbolsGrid.replaceChildren();

  filtered.forEach(item => {
    const [character, name] = item;

    const card = document.createElement("div");
    card.className = "symbol-card";
    card.title = "Apasă pentru a copia simbolul";

    const favorite = document.createElement("button");
    favorite.className = "favorite-btn";
    favorite.textContent = favorites.has(character) ? "★" : "☆";
    favorite.classList.toggle("active", favorites.has(character));
    favorite.title = "Adaugă la favorite";

    favorite.addEventListener("click", event => {
      event.stopPropagation();

      if (favorites.has(character)) {
        favorites.delete(character);
      } else {
        favorites.add(character);
      }

      renderSymbols();
    });

    const symbol = document.createElement("span");
    symbol.className = "symbol-character";
    symbol.textContent = character;

    const label = document.createElement("span");
    label.className = "symbol-name";
    label.textContent = name;

    card.append(favorite, symbol, label);

    card.addEventListener("click", async () => {
      combination.push(character);
      renderCombination();
      await copyValue(character);
    });

    symbolsGrid.append(card);
  });

  symbolCount.textContent = `${filtered.length} simboluri disponibile`;
  categoryTitle.textContent = getCategoryName(activeCategory);
  emptyState.hidden = filtered.length !== 0;
}

function renderCombination() {
  selectedSymbols.replaceChildren();

  if (combination.length === 0) {
    const placeholder = document.createElement("span");
    placeholder.className = "composer-placeholder";
    placeholder.textContent = "Simbolurile selectate vor apărea aici...";
    selectedSymbols.append(placeholder);
    return;
  }

  const text = document.createElement("span");
  text.textContent = combination.join(" ");
  selectedSymbols.append(text);
}

async function copyValue(value) {
  try {
    await navigator.clipboard.writeText(value);
    symbolStatus.textContent = "Copiat! ✓";
  } catch {
    symbolStatus.textContent = "Nu s-a putut copia automat. Poți copia din Symbol Composer.";
  }
}

document.querySelectorAll(".category-btn").forEach(button => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.category;

    document.querySelectorAll(".category-btn").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    renderSymbols();
  });
});

symbolSearch.addEventListener("input", renderSymbols);

document.getElementById("clearSearch").addEventListener("click", () => {
  symbolSearch.value = "";
  activeCategory = "all";

  document.querySelectorAll(".category-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.category === "all");
  });

  renderSymbols();
});

document.getElementById("copyCollection").addEventListener("click", () => {
  const query = symbolSearch.value.toLowerCase().trim();

  const visible = symbols.filter(item => {
    const categoryMatch =
      activeCategory === "all" ||
      item[2] === activeCategory ||
      (activeCategory === "favorites" && favorites.has(item[0]));

    const searchMatch =
      !query ||
      item[1].toLowerCase().includes(query) ||
      item[3].toLowerCase().includes(query) ||
      item[0].includes(query);

    return categoryMatch && searchMatch;
  });

  copyValue(visible.map(item => item[0]).join(" "));
});

document.getElementById("copyCombination").addEventListener("click", () => {
  const result = combination.join(" ") + (customText.value ? " " + customText.value : "");
  copyValue(result.trim());
});

document.getElementById("clearCombination").addEventListener("click", () => {
  combination = [];
  customText.value = "";
  renderCombination();
  symbolStatus.textContent = "Combinație resetată.";
});

renderSymbols();
renderCombination();
   

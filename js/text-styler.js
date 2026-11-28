
const sourceText = document.getElementById("sourceText");
const outputText = document.getElementById("outputText");
const previewText = document.getElementById("previewText");
const copyStatus = document.getElementById("copyStatus");

let currentOutput = "";

const alphabets = {
  bold: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳",
  italic: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻",
  script: "𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏",
  double: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫",
  monospace: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣",
  small: "ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ"
};

const boldUpper = "𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙";
const italicUpper = "𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡";
const scriptUpper = "𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩";
const doubleUpper = "𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ";
const monoUpper = "𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉";

function convertUnicode(text, style) {
  const lower = alphabets[style];

  const upper = {
    bold: boldUpper,
    italic: italicUpper,
    script: scriptUpper,
    double: doubleUpper,
    monospace: monoUpper,
    small: "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  }[style];

  const lowerMap = new Map(
    Array.from("abcdefghijklmnopqrstuvwxyz").map((char, index) =>
      [char, Array.from(lower)[index]]
    )
  );

  const upperMap = new Map(
    Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ").map((char, index) =>
      [char, Array.from(upper)[index]]
    )
  );

  return Array.from(text).map(char =>
    lowerMap.get(char) || upperMap.get(char) || char
  ).join("");
}

function formatDiscord(text, format) {
  const wrappers = {
    bold: ["**", "**"],
    italic: ["*", "*"],
    underline: ["__", "__"],
    strike: ["~~", "~~"],
    code: ["`", "`"],
    spoiler: ["||", "||"]
  };

  const [start, end] = wrappers[format];
  return text ? start + text + end : "";
}

function updateOutput() {
  currentOutput = sourceText.value;
  outputText.value = currentOutput;
  previewText.textContent = currentOutput || "Textul tău va apărea aici...";
}

sourceText.addEventListener("input", updateOutput);

document.querySelectorAll("[data-format]").forEach(button => {
  button.addEventListener("click", () => {
    const start = sourceText.selectionStart;
    const end = sourceText.selectionEnd;
    const selected = sourceText.value.slice(start, end);

    if (!selected) {
      copyStatus.textContent = "Selectează textul pe care vrei să îl formatezi.";
      return;
    }

    const formatted = formatDiscord(selected, button.dataset.format);

    sourceText.setRangeText(formatted, start, end, "select");
    updateOutput();
    sourceText.focus();
  });
});

document.querySelectorAll("[data-style]").forEach(button => {
  button.addEventListener("click", () => {
    const style = button.dataset.style;
    const start = sourceText.selectionStart;
    const end = sourceText.selectionEnd;
    const selected = sourceText.value.slice(start, end);

    if (!selected) {
      copyStatus.textContent = "Selectează textul pentru a aplica stilul.";
      return;
    }

    const converted = convertUnicode(selected, style);

    sourceText.setRangeText(converted, start, end, "select");
    updateOutput();
    sourceText.focus();
  });
});

async function copyValue(value) {
  if (!value) {
    copyStatus.textContent = "Nu există text de copiat.";
    return;
  }

  try {
    await navigator.clipboard.writeText(value);
    copyStatus.textContent = "Copiat cu succes! ✓";
  } catch {
    const temporary = document.createElement("textarea");
    temporary.value = value;
    temporary.style.position = "fixed";
    temporary.style.opacity = "0";
    document.body.append(temporary);
    temporary.select();

    const success = document.execCommand("copy");
    temporary.remove();

    copyStatus.textContent = success
      ? "Copiat cu succes! ✓"
      : "Nu s-a putut copia automat. Selectează și copiază manual.";
  }
}

document.getElementById("copyText").addEventListener("click", () => {
  copyValue(sourceText.value);
});

document.getElementById("copyOutput").addEventListener("click", () => {
  copyValue(outputText.value);
});

document.getElementById("resetText").addEventListener("click", () => {
  sourceText.value = "";
  currentOutput = "";
  outputText.value = "";
  previewText.textContent = "Textul tău va apărea aici...";
  copyStatus.textContent = "";
});
    

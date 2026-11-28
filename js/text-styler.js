
const sourceText = document.getElementById("sourceText");
const outputText = document.getElementById("outputText");
const previewText = document.getElementById("previewText");
const copyStatus = document.getElementById("copyStatus");

const styles = {
  bold: [
    "abcdefghijklmnopqrstuvwxyz",
    "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙"
  ],
  italic: [
    "abcdefghijklmnopqrstuvwxyz",
    "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡"
  ],
  script: [
    "abcdefghijklmnopqrstuvwxyz",
    "𝒶𝒷𝒸𝒹𝑒𝒻𝑔𝒽𝒾𝒿𝓀𝓁𝓂𝓃𝑜𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩"
  ],
  double: [
    "abcdefghijklmnopqrstuvwxyz",
    "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ"
  ],
  monospace: [
    "abcdefghijklmnopqrstuvwxyz",
    "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉"
  ]
};

function convertText(text, style) {
  const data = styles[style];
  if (!data) return text;

  const lowerMap = new Map(
    Array.from(data[0]).map((char, index) =>
      [char, Array.from(data[1])[index]]
    )
  );

  const upperMap = new Map(
    Array.from(data[2]).map((char, index) =>
      [char, Array.from(data[3])[index]]
    )
  );

  return Array.from(text).map(char =>
    lowerMap.get(char) || upperMap.get(char) || char
  ).join("");
}

function updateOutput() {
  outputText.value = sourceText.value;
  previewText.textContent = sourceText.value || "Textul tău va apărea aici...";
}

sourceText.addEventListener("input", updateOutput);

document.querySelectorAll("[data-style]").forEach(button => {
  button.addEventListener("click", () => {
    const start = sourceText.selectionStart;
    const end = sourceText.selectionEnd;
    const selected = sourceText.value.slice(start, end);

    if (!selected) {
      copyStatus.textContent = "Selectează textul înainte de a aplica stilul.";
      return;
    }

    const converted = convertText(selected, button.dataset.style);

    sourceText.setRangeText(converted, start, end, "end");
    updateOutput();
    sourceText.focus();
  });
});

const formats = {
  bold: ["**", "**"],
  italic: ["*", "*"],
  underline: ["__", "__"],
  strike: ["~~", "~~"],
  code: ["`", "`"],
  spoiler: ["||", "||"]
};

document.querySelectorAll("[data-format]").forEach(button => {
  button.addEventListener("click", () => {
    const start = sourceText.selectionStart;
    const end = sourceText.selectionEnd;
    const selected = sourceText.value.slice(start, end);

    if (!selected) {
      copyStatus.textContent = "Selectează textul înainte de formatare.";
      return;
    }

    const [before, after] = formats[button.dataset.format];

    sourceText.setRangeText(
      before + selected + after,
      start,
      end,
      "end"
    );

    updateOutput();
    sourceText.focus();
  });
});

async function copyText(text) {
  if (!text) {
    copyStatus.textContent = "Nu există text de copiat.";
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = "Text copiat cu succes! ✓";
  } catch {
    copyStatus.textContent = "Copiere indisponibilă. Selectează textul și copiază manual.";
  }
}

document.getElementById("copyText").addEventListener("click", () => {
  copyText(sourceText.value);
});

document.getElementById("copyOutput").addEventListener("click", () => {
  copyText(outputText.value);
});

document.getElementById("resetText").addEventListener("click", () => {
  sourceText.value = "";
  outputText.value = "";
  previewText.textContent = "Textul tău va apărea aici...";
  copyStatus.textContent = "";
});
    

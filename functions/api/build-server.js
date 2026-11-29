
const API = "https://discord.com/api/v10";

const PERMISSIONS = {
  ADMINISTRATOR: 0x8n,
  MANAGE_GUILD: 0x20n,
  MANAGE_CHANNELS: 0x10n,
  MANAGE_ROLES: 0x10000n
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

function hasPermission(value, permission) {
  try {
    return (BigInt(value || "0") & permission) === permission;
  } catch {
    return false;
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function discordRequest(path, token, method = "GET", body = null) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (response.status === 429) {
      const data = await response.json().catch(() => ({}));
      const wait = Math.min(
        Number(data.retry_after || 1) * 1000,
        10000
      );

      if (attempt < 3) {
        await delay(wait);
        continue;
      }

      throw new Error("Discord API este momentan limitat.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || `Discord API error ${response.status}`
      );
    }

    return data;
  }

  throw new Error("Cererea Discord nu a putut fi finalizată.");
}


async function getSession(request, env) {
  const cookies = request.headers.get("Cookie") || "";
  const match = cookies.match(/(?:^|;\s*)rocord_session=([^;]+)/);

  if (!match) return null;

  const id = match[1];

  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;

  const encrypted = await env.ROCORD_SESSIONS.get(`session:${id}`);

  if (!encrypted) return null;

  // Formatul salvat de discord-callback.js:
  // Base64(iv + ciphertext)
  const combined = Uint8Array.from(
    atob(encrypted),
    character => character.charCodeAt(0)
  );

  if (combined.length <= 12) {
    throw new Error("Datele sesiunii sunt invalide.");
  }

  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  const material = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(env.SESSION_SECRET)
  );

  const key = await crypto.subtle.importKey(
    "raw",
    material,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return JSON.parse(
    new TextDecoder().decode(decrypted)
  );
}


  if (!match) return null;

  const id = match[1];

  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;

  const encrypted = await env.ROCORD_SESSIONS.get(`session:${id}`);

  if (!encrypted) return null;

  const stored = JSON.parse(encrypted);

  const secret = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(env.SESSION_SECRET)
  );

  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    "AES-GCM",
    false,
    ["decrypt"]
  );

  const iv = Uint8Array.from(
    atob(stored.iv),
    character => character.charCodeAt(0)
  );

  const ciphertext = Uint8Array.from(
    atob(stored.data),
    character => character.charCodeAt(0)
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return JSON.parse(
    new TextDecoder().decode(decrypted)
  );
}

function validateStructure(server) {
  if (
    !server ||
    typeof server !== "object" ||
    !Array.isArray(server.categories) ||
    !Array.isArray(server.roles)
  ) {
    throw new Error("Structura serverului este invalidă.");
  }

  if (
    server.categories.length > 30 ||
    server.roles.length > 30
  ) {
    throw new Error("Maximum 30 categorii și 30 de roluri.");
  }

  let totalChannels = 0;

  for (const category of server.categories) {
    if (
      typeof category.name !== "string" ||
      !category.name.trim() ||
      category.name.length > 100 ||
      !Array.isArray(category.channels)
    ) {
      throw new Error("O categorie are date invalide.");
    }

    totalChannels += category.channels.length;

    for (const channel of category.channels) {
      if (
        typeof channel.name !== "string" ||
        !channel.name.trim() ||
        channel.name.length > 100 ||
        !["text", "voice"].includes(channel.type)
      ) {
        throw new Error("Un canal are date invalide.");
      }
    }
  }

  if (totalChannels > 100) {
    throw new Error("Maximum 100 de canale.");
  }

  for (const role of server.roles) {
    if (
      typeof role.name !== "string" ||
      !role.name.trim() ||
      role.name.length > 100
    ) {
      throw new Error("Un rol are un nume invalid.");
    }

    if (
      role.color &&
      !/^#[0-9a-fA-F]{6}$/.test(role.color)
    ) {
      throw new Error(`Culoare invalidă pentru rolul ${role.name}.`);
    }
  }

  return totalChannels;
}

function colorToInteger(color) {
  if (!color) return 0;

  return parseInt(color.replace("#", ""), 16);
}

export async function onRequestPost({ request, env }) {
  const created = {
    categories: 0,
    channels: 0,
    roles: 0
  };

  try {
    if (
      !env.ROCORD_SESSIONS ||
      !env.SESSION_SECRET ||
      !env.DISCORD_BOT_TOKEN
    ) {
      return json({
        success: false,
        error: "Configurația Cloudflare este incompletă."
      }, 500);
    }

    const origin = request.headers.get("Origin");

    if (origin && origin !== new URL(request.url).origin) {
      return json({
        success: false,
        error: "Origine neautorizată."
      }, 403);
    }

    const session = await getSession(request, env);

    if (
      !session ||
      !session.user ||
      !session.access_token ||
      session.session_expires_at < Date.now()
    ) {
      return json({
        success: false,
        error: "Sesiune expirată. Reconectează-te cu Discord."
      }, 401);
    }

    const body = await request.json();
    const guildId = String(body.guild_id || "");
    const server = body.server;

    if (!/^\d{17,20}$/.test(guildId)) {
      return json({
        success: false,
        error: "ID-ul serverului este invalid."
      }, 400);
    }

    const totalChannels = validateStructure(server);

    // Verificăm permisiunile utilizatorului.
    const userResponse = await fetch(
      `${API}/users/@me/guilds`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      }
    );

    if (!userResponse.ok) {
      return json({
        success: false,
        error: "Reconectează-te cu Discord și încearcă din nou."
      }, 401);
    }

    const userGuilds = await userResponse.json();

    const userGuild = userGuilds.find(
      guild => guild.id === guildId
    );

    if (!userGuild) {
      return json({
        success: false,
        error: "Nu ai acces la acest server."
      }, 403);
    }

    const userCanManage =
      userGuild.owner === true ||
      hasPermission(
        userGuild.permissions,
        PERMISSIONS.ADMINISTRATOR
      ) ||
      hasPermission(
        userGuild.permissions,
        PERMISSIONS.MANAGE_GUILD
      );

    if (!userCanManage) {
      return json({
        success: false,
        error: "Nu ai permisiunea necesară pentru acest server."
      }, 403);
    }

    // Verificăm botul.
    const botGuild = await discordRequest(
      `/guilds/${guildId}`,
      env.DISCORD_BOT_TOKEN
    );

    const botMember = await discordRequest(
      `/guilds/${guildId}/members/@me`,
      env.DISCORD_BOT_TOKEN
    );

    const guildRoles = await discordRequest(
      `/guilds/${guildId}/roles`,
      env.DISCORD_BOT_TOKEN
    );

    const botRoleIds = botMember.roles || [];

    const botPermissions = guildRoles
      .filter(role =>
        role.id === guildId || botRoleIds.includes(role.id)
      )
      .reduce(
        (total, role) =>
          total | BigInt(role.permissions || "0"),
        0n
      );

    const botIsAdmin = hasPermission(
      botPermissions,
      PERMISSIONS.ADMINISTRATOR
    );

    if (
      !botIsAdmin &&
      (
        !hasPermission(botPermissions, PERMISSIONS.MANAGE_CHANNELS) ||
        !hasPermission(botPermissions, PERMISSIONS.MANAGE_ROLES)
      )
    ) {
      return json({
        success: false,
        error: "Botul nu are Manage Channels și Manage Roles."
      }, 403);
    }

    // Citim elementele deja existente.
    const existingChannels = await discordRequest(
      `/guilds/${guildId}/channels`,
      env.DISCORD_BOT_TOKEN
    );

    const existingRoles = await discordRequest(
      `/guilds/${guildId}/roles`,
      env.DISCORD_BOT_TOKEN
    );

    // Creăm categoriile și canalele lipsă.
    for (const category of server.categories) {
      let categoryObject = existingChannels.find(
        item =>
          item.type === 4 &&
          item.name.toLowerCase() === category.name.trim().toLowerCase()
      );

      if (!categoryObject) {
        categoryObject = await discordRequest(
          `/guilds/${guildId}/channels`,
          env.DISCORD_BOT_TOKEN,
          "POST",
          {
            name: category.name.trim(),
            type: 4
          }
        );

        created.categories++;
      }

      for (const channel of category.channels) {
        const channelType = channel.type === "voice" ? 2 : 0;

        const alreadyExists = existingChannels.some(
          item =>
            item.parent_id === categoryObject.id &&
            item.type === channelType &&
            item.name.toLowerCase() === channel.name.trim().toLowerCase()
        );

        if (alreadyExists) continue;

        await discordRequest(
          `/guilds/${guildId}/channels`,
          env.DISCORD_BOT_TOKEN,
          "POST",
          {
            name: channel.name.trim(),
            type: channelType,
            parent_id: categoryObject.id
          }
        );

        created.channels++;
      }
    }

    // Creăm rolurile lipsă.
    // Rolurile noi primesc inițial permisiuni zero.
    for (const role of server.roles) {
      const alreadyExists = existingRoles.some(
        item =>
          item.name.toLowerCase() === role.name.trim().toLowerCase()
      );

      if (alreadyExists) continue;

      await discordRequest(
        `/guilds/${guildId}/roles`,
        env.DISCORD_BOT_TOKEN,
        "POST",
        {
          name: role.name.trim(),
          color: colorToInteger(role.color),
          permissions: "0",
          hoist: false,
          mentionable: false
        }
      );

      created.roles++;
    }

    return json({
      success: true,
      message: "Structura Discord a fost creată cu succes!",
      guild: {
        id: botGuild.id,
        name: botGuild.name
      },
      created,
      skippedDuplicates: true,
      summary: {
        requestedCategories: server.categories.length,
        requestedChannels: totalChannels,
        requestedRoles: server.roles.length
      }
    });

  } catch (error) {
    console.error("ROCORD BUILD ERROR:", error);

    return json({
      success: false,
      partial: (
        created.categories +
        created.channels +
        created.roles
      ) > 0,
      error: error.message || "Eroare la construirea serverului.",
      created
    }, 500);
  }
      }
        

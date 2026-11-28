
const API = "https://discord.com/api/v10";

const MANAGE_GUILD = 0x20n;
const ADMINISTRATOR = 0x8n;
const MANAGE_CHANNELS = 0x10n;
const MANAGE_ROLES = 0x10000n;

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
    const permissions = BigInt(value || "0");
    return (permissions & permission) === permission;
  } catch {
    return false;
  }
}

async function discordRequest(path, token, method = "GET", body = null) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || `Discord API error ${response.status}`
    );
  }

  return data;
}

async function getSession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|;\s*)rocord_session=([^;]+)/);

  if (!match) return null;

  const id = match[1];

  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;

  const encrypted = await env.ROCORD_SESSIONS.get(`session:${id}`);

  if (!encrypted) return null;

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

  const stored = JSON.parse(encrypted);
  const iv = Uint8Array.from(atob(stored.iv), c => c.charCodeAt(0));
  const ciphertext = Uint8Array.from(
    atob(stored.data),
    c => c.charCodeAt(0)
  );

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return JSON.parse(new TextDecoder().decode(decrypted));
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.ROCORD_SESSIONS ||
        !env.SESSION_SECRET ||
        !env.DISCORD_BOT_TOKEN) {
      return json({
        success: false,
        error: "Configurația serverului este incompletă."
      }, 500);
    }

    const session = await getSession(request, env);

    if (!session || !session.user || !session.user.id) {
      return json({
        success: false,
        error: "Sesiune expirată. Reconectează-te cu Discord."
      }, 401);
    }

    if (session.session_expires_at < Date.now()) {
      return json({
        success: false,
        error: "Sesiunea a expirat. Reconectează-te."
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

    if (!server ||
        typeof server !== "object" ||
        !Array.isArray(server.categories) ||
        !Array.isArray(server.roles)) {
      return json({
        success: false,
        error: "Structura serverului este invalidă."
      }, 400);
    }

    if (
      server.categories.length > 30 ||
      server.roles.length > 30
    ) {
      return json({
        success: false,
        error: "Structura depășește limitele ROCORD."
      }, 400);
    }

    const categories = server.categories;

    let totalChannels = 0;

    for (const category of categories) {
      if (
        typeof category.name !== "string" ||
        !category.name.trim() ||
        category.name.length > 100 ||
        !Array.isArray(category.channels)
      ) {
        return json({
          success: false,
          error: "O categorie are date invalide."
        }, 400);
      }

      totalChannels += category.channels.length;

      for (const channel of category.channels) {
        if (
          typeof channel.name !== "string" ||
          !channel.name.trim() ||
          channel.name.length > 100 ||
          !["text", "voice"].includes(channel.type)
        ) {
          return json({
            success: false,
            error: "Un canal are date invalide."
          }, 400);
        }
      }
    }

    if (totalChannels > 100) {
      return json({
        success: false,
        error: "Sunt permise maximum 100 de canale."
      }, 400);
    }

    for (const role of server.roles) {
      if (
        typeof role.name !== "string" ||
        !role.name.trim() ||
        role.name.length > 100
      ) {
        return json({
          success: false,
          error: "Un rol are un nume invalid."
        }, 400);
      }
    }

    // Verificăm drepturile utilizatorului în Discord.
    const userGuildsResponse = await fetch(
      `${API}/users/@me/guilds`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      }
    );

    if (!userGuildsResponse.ok) {
      return json({
        success: false,
        error: "Nu am putut verifica permisiunile contului Discord."
      }, 401);
    }

    const userGuilds = await userGuildsResponse.json();
    const userGuild = userGuilds.find(g => g.id === guildId);

    if (!userGuild) {
      return json({
        success: false,
        error: "Nu ai acces la acest server."
      }, 403);
    }

    const canManageGuild =
      userGuild.owner === true ||
      hasPermission(userGuild.permissions, ADMINISTRATOR) ||
      hasPermission(userGuild.permissions, MANAGE_GUILD);

    if (!canManageGuild) {
      return json({
        success: false,
        error: "Nu ai permisiunea Manage Server."
      }, 403);
    }

    // Verificăm botul și permisiunile sale actuale.
    const botGuild = await discordRequest(
      `/guilds/${guildId}`,
      env.DISCORD_BOT_TOKEN
    );

    const botMember = await discordRequest(
      `/guilds/${guildId}/members/@me`,
      env.DISCORD_BOT_TOKEN
    );

    const botRoleIds = botMember.roles || [];

    const botRoles = await discordRequest(
      `/guilds/${guildId}/roles`,
      env.DISCORD_BOT_TOKEN
    );

    const botPermissions = botRoles
      .filter(role => botRoleIds.includes(role.id))
      .reduce(
        (permissions, role) =>
          permissions | BigInt(role.permissions || "0"),
        0n
      );

    const botIsAdmin = hasPermission(
      botPermissions,
      ADMINISTRATOR
    );

    if (
      !botIsAdmin &&
      (
        !hasPermission(botPermissions, MANAGE_CHANNELS) ||
        !hasPermission(botPermissions, MANAGE_ROLES)
      )
    ) {
      return json({
        success: false,
        error: "Botul nu are Manage Channels și Manage Roles."
      }, 403);
    }

    // Confirmăm că serverul este cel verificat.
    if (botGuild.id !== guildId) {
      return json({
        success: false,
        error: "Verificarea serverului a eșuat."
      }, 403);
    }

    // Acest endpoint este pregătit pentru execuția structurii.
    // Următoarea etapă va adăuga crearea efectivă a categoriilor,
    // canalelor și rolurilor, cu progres și protecție la duplicate.

    return json({
      success: true,
      verified: true,
      message: "Serverul și permisiunile au fost verificate.",
      guild_id: guildId,
      guild_name: botGuild.name,
      planned: {
        categories: categories.length,
        channels: totalChannels,
        roles: server.roles.length
      }
    });

  } catch (error) {
    console.error("ROCORD BUILD SERVER:", error);

    return json({
      success: false,
      error: "A apărut o eroare la verificarea serverului."
    }, 500);
  }
        }
      

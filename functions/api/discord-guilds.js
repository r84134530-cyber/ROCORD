
async function getKey(secret) {
  const material = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret)
  );

  return crypto.subtle.importKey(
    "raw",
    material,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

async function decryptSession(value, secret) {
  const bytes = Uint8Array.from(
    atob(value),
    c => c.charCodeAt(0)
  );

  const key = await getKey(secret);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) },
    key,
    bytes.slice(12)
  );

  return JSON.parse(new TextDecoder().decode(decrypted));
}

async function encryptSession(data, secret) {
  const key = await getKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  );

  const result = new Uint8Array(12 + encrypted.byteLength);
  result.set(iv);
  result.set(new Uint8Array(encrypted), 12);

  return btoa(String.fromCharCode(...result));
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

async function discordFetch(path, token) {
  return fetch(`https://discord.com/api/v10${path}`, {
    headers: { Authorization: `Bot ${token}` }
  });
}

async function checkBotGuild(guildId, botId, botToken) {
  const guildResponse = await discordFetch(
    `/guilds/${guildId}`,
    botToken
  );

  if (!guildResponse.ok) {
    return {
      botInstalled: false,
      botCanManageChannels: false,
      botCanManageRoles: false
    };
  }

  const [memberResponse, rolesResponse] = await Promise.all([
    discordFetch(`/guilds/${guildId}/members/${botId}`, botToken),
    discordFetch(`/guilds/${guildId}/roles`, botToken)
  ]);

  if (!memberResponse.ok || !rolesResponse.ok) {
    return {
      botInstalled: true,
      botCanManageChannels: false,
      botCanManageRoles: false
    };
  }

  const member = await memberResponse.json();
  const roles = await rolesResponse.json();

  const assignedRoleIds = new Set([
    guildId,
    ...(member.roles || [])
  ]);

  let permissions = 0n;

  for (const role of roles) {
    if (assignedRoleIds.has(role.id)) {
      permissions |= BigInt(role.permissions);
    }
  }

  const administrator = (permissions & 0x8n) !== 0n;

  return {
    botInstalled: true,
    botCanManageChannels:
      administrator || (permissions & 0x10n) !== 0n,
    botCanManageRoles:
      administrator || (permissions & 0x10000n) !== 0n
  };
}

export async function onRequestGet({ request, env }) {
  try {
    if (
      !env.ROCORD_SESSIONS ||
      !env.SESSION_SECRET ||
      !env.DISCORD_CLIENT_ID ||
      !env.DISCORD_CLIENT_SECRET ||
      !env.DISCORD_BOT_TOKEN
    ) {
      return json({
        success: false,
        error: "Configurare incompletă."
      }, 500);
    }

    const cookie = request.headers.get("Cookie") || "";
    const sessionId = cookie.match(
      /(?:^|;\s*)rocord_session=([^;]+)/
    )?.[1];

    if (!sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
      return json({
        success: false,
        error: "Trebuie să te conectezi cu Discord."
      }, 401);
    }

    const sessionKey = `session:${sessionId}`;
    const stored = await env.ROCORD_SESSIONS.get(sessionKey);

    if (!stored) {
      return json({
        success: false,
        error: "Sesiunea a expirat."
      }, 401);
    }

    const session = await decryptSession(
      stored,
      env.SESSION_SECRET
    );

    if (session.session_expires_at <= Date.now()) {
      await env.ROCORD_SESSIONS.delete(sessionKey);
      return json({
        success: false,
        error: "Sesiunea a expirat."
      }, 401);
    }

    // Reînnoim tokenul utilizatorului dacă este necesar.
    if (session.token_expires_at <= Date.now() + 60000) {
      const refreshResponse = await fetch(
        "https://discord.com/api/v10/oauth2/token",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: new URLSearchParams({
            client_id: env.DISCORD_CLIENT_ID,
            client_secret: env.DISCORD_CLIENT_SECRET,
            grant_type: "refresh_token",
            refresh_token: session.refresh_token
          })
        }
      );

      if (!refreshResponse.ok) {
        await env.ROCORD_SESSIONS.delete(sessionKey);
        return json({
          success: false,
          error: "Reconectează contul Discord."
        }, 401);
      }

      const tokens = await refreshResponse.json();

      session.access_token = tokens.access_token;
      session.refresh_token = tokens.refresh_token;
      session.token_expires_at =
        Date.now() + tokens.expires_in * 1000;
    }

    // Preluăm lista actuală de servere ale utilizatorului.
    const userGuildsResponse = await fetch(
      "https://discord.com/api/v10/users/@me/guilds",
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      }
    );

    if (!userGuildsResponse.ok) {
      return json({
        success: false,
        error: "Nu am putut verifica serverele Discord."
      }, 502);
    }

    const userGuilds = await userGuildsResponse.json();

    // Salvăm tokenurile actualizate.
    const updatedSession = await encryptSession(
      session,
      env.SESSION_SECRET
    );

    await env.ROCORD_SESSIONS.put(
      sessionKey,
      updatedSession,
      {
        expirationTtl: Math.max(
          60,
          Math.floor(
            (session.session_expires_at - Date.now()) / 1000
          )
        )
      }
    );

    // Verificăm identitatea botului.
    const botUserResponse = await discordFetch(
      "/users/@me",
      env.DISCORD_BOT_TOKEN
    );

    if (!botUserResponse.ok) {
      return json({
        success: false,
        error: "Tokenul botului ROCORD nu funcționează."
      }, 500);
    }

    const botUser = await botUserResponse.json();

    const manageableGuilds = userGuilds.filter(guild => {
      const permissions = BigInt(guild.permissions || "0");

      return (
        guild.owner === true ||
        (permissions & 0x8n) !== 0n ||
        (permissions & 0x20n) !== 0n
      );
    });

    const results = [];

    // Verificăm maximum 5 servere simultan.
    for (let i = 0; i < manageableGuilds.length; i += 5) {
      const batch = manageableGuilds.slice(i, i + 5);

      const checked = await Promise.all(
        batch.map(async guild => {
          const botStatus = await checkBotGuild(
            guild.id,
            botUser.id,
            env.DISCORD_BOT_TOKEN
          );

          const permissions = BigInt(guild.permissions || "0");

          const canManageGuild =
            guild.owner === true ||
            (permissions & 0x8n) !== 0n ||
            (permissions & 0x20n) !== 0n;

          return {
            id: guild.id,
            name: guild.name,
            icon: guild.icon,
            canManageGuild,
            ...botStatus,
            ready:
              canManageGuild &&
              botStatus.botInstalled &&
              botStatus.botCanManageChannels &&
              botStatus.botCanManageRoles
          };
        })
      );

      results.push(...checked);
    }

    return json({
      success: true,
      guilds: results
    });

  } catch {
    return json({
      success: false,
      error: "A apărut o eroare la verificarea serverelor."
    }, 500);
  }
      }
         

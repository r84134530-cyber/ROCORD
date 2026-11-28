
async function getEncryptionKey(secret) {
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

async function encryptSession(data, secret) {
  const key = await getEncryptionKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  );

  const bytes = new Uint8Array(encrypted);
  const combined = new Uint8Array(iv.length + bytes.length);
  combined.set(iv);
  combined.set(bytes, iv.length);

  return btoa(String.fromCharCode(...combined));
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const headers = new Headers({
    "Content-Type": "text/html; charset=UTF-8",
    "Cache-Control": "no-store"
  });

  headers.append(
    "Set-Cookie",
    "rocord_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/discord-callback; Max-Age=0"
  );

  function response(message, status = 400) {
    return new Response(
      `<!doctype html>
      <html lang="ro">
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width">
      <title>ROCORD</title>
      <body style="background:#080b14;color:white;font:16px Arial;padding:40px">
      <h2>ROCORD</h2>
      <p>${message}</p>
      <a style="color:#9b8cff" href="/">Înapoi la ROCORD</a>
      </body></html>`,
      { status, headers }
    );
  }

  try {
    if (
      !env.DISCORD_CLIENT_ID ||
      !env.DISCORD_CLIENT_SECRET ||
      !env.SESSION_SECRET ||
      !env.ROCORD_SESSIONS
    ) {
      return response("Configurarea ROCORD este incompletă.", 500);
    }

    if (!code || !state) {
      return response("Lipsesc datele autorizării.");
    }

    const cookieHeader = request.headers.get("Cookie") || "";
    const cookieState = cookieHeader.match(
      /(?:^|;\s*)rocord_oauth_state=([^;]+)/
    )?.[1];

    if (!cookieState || cookieState !== state) {
      return response("Verificarea de securitate a eșuat.");
    }

    const stateKey = `oauth_state:${state}`;
    const savedState = await env.ROCORD_SESSIONS.get(stateKey);

    if (savedState !== "pending") {
      return response("Autorizarea a expirat sau a fost deja folosită.");
    }

    await env.ROCORD_SESSIONS.delete(stateKey);

    const redirectUri =
      "https://rocord-3h2.pages.dev/api/discord-callback";

    const tokenResponse = await fetch(
      "https://discord.com/api/v10/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: env.DISCORD_CLIENT_ID,
          client_secret: env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri
        })
      }
    );

    if (!tokenResponse.ok) {
      return response("Discord nu a putut confirma autorizarea.");
    }

    const tokens = await tokenResponse.json();

    const authorization = {
      Authorization: `Bearer ${tokens.access_token}`
    };

    const [userResponse, guildsResponse] = await Promise.all([
      fetch("https://discord.com/api/v10/users/@me", {
        headers: authorization
      }),
      fetch("https://discord.com/api/v10/users/@me/guilds", {
        headers: authorization
      })
    ]);

    if (!userResponse.ok || !guildsResponse.ok) {
      return response("Nu am putut prelua contul sau serverele Discord.");
    }

    const user = await userResponse.json();
    const guilds = await guildsResponse.json();

    const sessionId = crypto.randomUUID();

    const sessionData = {
      user: {
        id: user.id,
        username: user.username,
        global_name: user.global_name || null
      },
      guilds: guilds.map(guild => ({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        owner: guild.owner,
        permissions: guild.permissions
      })),
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
    token_expires_at: Date.now() + tokens.expires_in * 1000,
session_expires_at: Date.now() + 604800000,
created_at: Date.now()
    };

    const encrypted = await encryptSession(
      sessionData,
      env.SESSION_SECRET
    );

    await env.ROCORD_SESSIONS.put(
      `session:${sessionId}`,
      encrypted,
      { expirationTtl: 604800 }
    );

    headers.append(
      "Set-Cookie",
      `rocord_session=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`
    );

    return new Response(
      `<!doctype html>
      <html lang="ro">
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width">
      <title>ROCORD</title>
      <body style="background:#080b14;color:white;font:16px Arial;padding:40px">
      <h2>Conectare reușită!</h2>
      <p>Bun venit, ${escapeHTML(user.username)}!</p>
      <p>Contul Discord a fost conectat la ROCORD.</p>
      <a style="color:#9b8cff" href="/">Înapoi la ROCORD</a>
      </body></html>`,
      { status: 200, headers }
    );

  } catch (error) {
    return response("A apărut o eroare la conectarea Discord.", 500);
  }
        }

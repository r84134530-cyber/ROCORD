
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

async function decryptSession(encrypted, secret) {
  const raw = Uint8Array.from(
    atob(encrypted),
    c => c.charCodeAt(0)
  );

  const key = await getEncryptionKey(secret);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: raw.slice(0, 12) },
    key,
    raw.slice(12)
  );

  return JSON.parse(new TextDecoder().decode(decrypted));
}

async function encryptSession(data, secret) {
  const key = await getEncryptionKey(secret);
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

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

export async function onRequestGet({ request, env }) {
  const cookie = request.headers.get("Cookie") || "";
  const sessionId = cookie.match(
    /(?:^|;\s*)rocord_session=([^;]+)/
  )?.[1];

  if (!sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
    return json({ success: false, connected: false }, 401);
  }

  const key = `session:${sessionId}`;

  try {
    let encrypted = await env.ROCORD_SESSIONS.get(key);

    if (!encrypted) {
      return json({ success: false, connected: false }, 401);
    }

    let session = await decryptSession(
      encrypted,
      env.SESSION_SECRET
    );

    if (session.session_expires_at <= Date.now()) {
      await env.ROCORD_SESSIONS.delete(key);
      return json({ success: false, connected: false }, 401);
    }

    // Reînnoim tokenul dacă expiră în următoarele 60 de secunde.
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
        await env.ROCORD_SESSIONS.delete(key);

        return json({
          success: false,
          connected: false,
          reason: "reauthorization_required"
        }, 401);
      }

      const tokens = await refreshResponse.json();

      session.access_token = tokens.access_token;
      session.refresh_token = tokens.refresh_token;
      session.token_expires_at =
        Date.now() + tokens.expires_in * 1000;

      encrypted = await encryptSession(
        session,
        env.SESSION_SECRET
      );

      await env.ROCORD_SESSIONS.put(key, encrypted, {
        expirationTtl: Math.max(
          60,
          Math.floor(
            (session.session_expires_at - Date.now()) / 1000
          )
        )
      });
    }

    return json({
      success: true,
      connected: true,
      user: session.user,
      guilds: session.guilds
    });

  } catch {
    return json({
      success: false,
      connected: false,
      reason: "session_error"
    }, 500);
  }
}

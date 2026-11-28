
async function decryptSession(encrypted, secret) {
  const raw = Uint8Array.from(
    atob(encrypted),
    character => character.charCodeAt(0)
  );

  const iv = raw.slice(0, 12);
  const ciphertext = raw.slice(12);

  const material = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret)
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

  return JSON.parse(new TextDecoder().decode(decrypted));
}

export async function onRequestGet({ request, env }) {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  try {
    const cookie = request.headers.get("Cookie") || "";
    const sessionId = cookie.match(
      /(?:^|;\s*)rocord_session=([^;]+)/
    )?.[1];

    if (!sessionId) {
      return Response.json(
        { success: false, connected: false },
        { status: 401, headers }
      );
    }

    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
      return Response.json(
        { success: false, connected: false },
        { status: 401, headers }
      );
    }

    const encrypted = await env.ROCORD_SESSIONS.get(
      `session:${sessionId}`
    );

    if (!encrypted) {
      return Response.json(
        { success: false, connected: false },
        { status: 401, headers }
      );
    }

    const session = await decryptSession(
      encrypted,
      env.SESSION_SECRET
    );

    if (session.session_expires_at <= Date.now()) {
      await env.ROCORD_SESSIONS.delete(`session:${sessionId}`);

      return Response.json(
        { success: false, connected: false },
        { status: 401, headers }
      );
    }

    return Response.json({
      success: true,
      connected: true,
      user: session.user,
      guilds: session.guilds.map(guild => ({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        owner: guild.owner,
        permissions: guild.permissions
      }))
    }, { headers });

  } catch {
    return Response.json(
      { success: false, connected: false },
      { status: 500, headers }
    );
  }
}


export async function onRequestGet({ request, env }) {
  const clientId = env.DISCORD_CLIENT_ID;
  const redirectUri = "https://rocord-3h2.pages.dev/api/discord-callback";

  if (!clientId || !env.SESSION_SECRET || !env.ROCORD_SESSIONS) {
    return new Response("Configurarea ROCORD este incompletă.", {
      status: 500
    });
  }

  const state = crypto.randomUUID();

  await env.ROCORD_SESSIONS.put(
    `oauth_state:${state}`,
    "pending",
    { expirationTtl: 600 }
  );

  const cookie = [
    `rocord_oauth_state=${state}`,
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Path=/api/discord-callback",
    "Max-Age=600"
  ].join("; ");

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify guilds",
    state
  });

  return new Response(null, {
    status: 302,
    headers: {
      Location: `https://discord.com/oauth2/authorize?${params}`,
      "Set-Cookie": cookie,
      "Cache-Control": "no-store"
    }
  });
}

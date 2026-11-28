
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const returnedError = url.searchParams.get("error");

  const headers = {
    "Content-Type": "text/html; charset=UTF-8",
    "Cache-Control": "no-store",
    "Set-Cookie":
      "rocord_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/discord-callback; Max-Age=0"
  };

  function response(message, status = 400) {
    return new Response(
      `<!doctype html>
      <html lang="ro">
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width">
      <title>ROCORD</title>
      <body style="background:#080b14;color:white;font:16px Arial;padding:40px">
      <h2>ROCORD</h2><p>${message}</p>
      <a style="color:#9b8cff" href="/">Înapoi la ROCORD</a>
      </body></html>`,
      { status, headers }
    );
  }

  if (returnedError) {
    return response("Autorizarea Discord a fost anulată.");
  }

  if (!code || !state) {
    return response("Lipsesc datele autorizării.");
  }

  const cookieHeader = request.headers.get("Cookie") || "";
  const cookieState = cookieHeader.match(
    /(?:^|;\s*)rocord_oauth_state=([^;]+)/
  )?.[1];

  if (!cookieState || cookieState !== state) {
    return response("Verificarea de securitate a eșuat. Încearcă din nou.");
  }

  const stateKey = `oauth_state:${state}`;
  const savedState = await env.ROCORD_SESSIONS.get(stateKey);

  if (savedState !== "pending") {
    return response("Codul de autorizare a expirat sau a fost deja folosit.");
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

  const tokenData = await tokenResponse.json();

  const userResponse = await fetch(
    "https://discord.com/api/v10/users/@me",
    {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`
      }
    }
  );

  if (!userResponse.ok) {
    return response("Nu am putut identifica utilizatorul Discord.");
  }

  const user = await userResponse.json();

  // Sesiunea persistentă va fi creată în pasul următor.
  // Nu expunem tokenul Discord în browser.

  return response(
    `Contul Discord a fost autorizat cu succes. Bun venit, ${String(user.username).replace(/[&<>"']/g, "")}!`
  , 200);
}

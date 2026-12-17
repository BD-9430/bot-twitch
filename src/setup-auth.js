import http from 'http';
import url from 'url';
import { CONFIG, BOT_SCOPES, BROADCASTER_SCOPES } from './config.js';
import { loadTokens, saveTokens } from './storage.js';

const REDIRECT_URI = CONFIG.redirectUri;

if (!CONFIG.clientId || !CONFIG.clientSecret || CONFIG.clientId === 'votre_client_id_ici') {
  console.error('\n❌ ERREUR : Identifiants Twitch manquants !');
  console.error('Veuillez configurer TWITCH_CLIENT_ID et TWITCH_CLIENT_SECRET dans votre fichier .env avant de lancer cette commande.\n');
  process.exit(1);
}

function getAuthUrl(accountType) {
  const scopes = accountType === 'bot' ? BOT_SCOPES : BROADCASTER_SCOPES;
  const state = accountType;

  const params = new URLSearchParams({
    client_id: CONFIG.clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: scopes.join(' '),
    state: state,
    force_verify: 'true'
  });

  return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
}

async function exchangeCodeForTokens(code) {
  const params = new URLSearchParams({
    client_id: CONFIG.clientId,
    client_secret: CONFIG.clientSecret,
    code: code,
    grant_type: 'authorization_code',
    redirect_uri: REDIRECT_URI
  });

  const response = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Échec de l'échange de token (${response.status}): ${errorText}`);
  }

  return await response.json();
}

async function validateToken(accessToken) {
  const response = await fetch('https://id.twitch.tv/oauth2/validate', {
    headers: { 'Authorization': `OAuth ${accessToken}` }
  });

  if (!response.ok) {
    throw new Error('Impossible de valider le token auprès de Twitch');
  }

  return await response.json();
}

function renderHtml(tokens, message = null) {
  const botConnected = !!tokens?.bot?.accessToken;
  const broadcasterConnected = !!tokens?.broadcaster?.accessToken;
  const isComplete = botConnected && broadcasterConnected;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Configuration TWITCHBOT - Twitch</title>
  <style>
    :root {
      --bg: #0e0e10;
      --card: #18181b;
      --purple: #9146ff;
      --purple-hover: #772ce8;
      --green: #00f59b;
      --text: #efeff1;
      --muted: #adadb8;
      --border: #2f2f35;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      margin: 0;
      padding: 20px;
      box-sizing: border-box;
    }
    .container {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      max-width: 650px;
      width: 100%;
      padding: 35px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    h1 {
      margin-top: 0;
      font-size: 26px;
      color: #fff;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .desc {
      color: var(--muted);
      line-height: 1.5;
      margin-bottom: 25px;
    }
    .banner {
      padding: 12px 18px;
      border-radius: 8px;
      margin-bottom: 25px;
      font-weight: 500;
    }
    .banner-success {
      background: rgba(0, 245, 155, 0.15);
      border: 1px solid var(--green);
      color: var(--green);
    }
    .step-card {
      background: #1f1f23;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
    }
    .step-info h3 {
      margin: 0 0 6px 0;
      font-size: 17px;
    }
    .step-info p {
      margin: 0;
      color: var(--muted);
      font-size: 13px;
    }
    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: bold;
      margin-top: 6px;
    }
    .badge-ok {
      background: rgba(0, 245, 155, 0.2);
      color: var(--green);
    }
    .badge-wait {
      background: rgba(255, 255, 255, 0.1);
      color: var(--muted);
    }
    .btn {
      display: inline-block;
      background: var(--purple);
      color: white;
      text-decoration: none;
      font-weight: 600;
      padding: 10px 20px;
      border-radius: 6px;
      transition: background 0.2s;
      white-space: nowrap;
      text-align: center;
    }
    .btn:hover {
      background: var(--purple-hover);
    }
    .btn-secondary {
      background: #2f2f35;
      color: #fff;
    }
    .btn-secondary:hover {
      background: #3b3b44;
    }
    .complete-box {
      background: rgba(145, 70, 255, 0.1);
      border: 1px solid var(--purple);
      border-radius: 8px;
      padding: 20px;
      margin-top: 25px;
      text-align: center;
    }
    code {
      background: #000;
      padding: 2px 6px;
      border-radius: 4px;
      color: var(--green);
      font-family: Consolas, monospace;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🤖 Configuration d'TWITCHBOT</h1>
    <p class="desc">
      Pour que <strong>TWITCHBOT</strong> puisse se connecter au chat, recevoir les alertes EventSub (live, pubs, follows) et déclarer son statut officiel de bot auprès de Twitch, deux autorisations sont requises.
    </p>

    ${message ? `<div class="banner banner-success">${message}</div>` : ''}

    <div class="step-card">
      <div class="step-info">
        <h3>1. Compte Bot (${CONFIG.botUsername})</h3>
        <p>Autorise le bot à chatter, diffuser des annonces (/announce) et être identifié en tant que bot par Twitch.</p>
        ${botConnected 
          ? `<span class="badge badge-ok">✅ Connecté : @${tokens.bot.userName} (ID: ${tokens.bot.userId})</span>` 
          : `<span class="badge badge-wait">⏳ En attente de connexion</span>`}
      </div>
      <div>
        <a class="btn ${botConnected ? 'btn-secondary' : ''}" href="/auth/start?type=bot">
          ${botConnected ? 'Reconnexion' : 'Connecter le Bot'}
        </a>
      </div>
    </div>

    <div class="step-card">
      <div class="step-info">
        <h3>2. Chaîne Streamer (@${CONFIG.broadcasterChannel})</h3>
        <p>Autorise l'écoute des débuts de live, alertes de pubs, follows et diffusion d'annonces (/announce).</p>
        ${broadcasterConnected 
          ? `<span class="badge badge-ok">✅ Connecté : @${tokens.broadcaster.userName} (ID: ${tokens.broadcaster.userId})</span>` 
          : `<span class="badge badge-wait">⏳ En attente de connexion</span>`}
      </div>
      <div>
        <a class="btn ${broadcasterConnected ? 'btn-secondary' : ''}" href="/auth/start?type=broadcaster">
          ${broadcasterConnected ? 'Reconnexion' : 'Connecter le Streamer'}
        </a>
      </div>
    </div>

    ${isComplete ? `
    <div class="complete-box">
      <h3 style="margin-top:0; color:var(--green);">🎉 Configuration terminée avec succès !</h3>
      <p style="margin-bottom:15px; color:var(--text);">Les tokens ont été sauvegardés dans <code>data/tokens.json</code>.</p>
      <p style="margin:0; font-size:14px; color:var(--muted);">
        Vous pouvez maintenant fermer cette page et lancer le bot avec la commande :<br><br>
        <code>npm start</code>
      </p>
    </div>` : ''}
  </div>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  let tokens = loadTokens() || {};

  try {
    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderHtml(tokens));
      return;
    }

    if (pathname === '/auth/start') {
      const type = parsedUrl.query.type;
      if (type !== 'bot' && type !== 'broadcaster') {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end("Type d'authentification invalide. Utilisez 'bot' ou 'broadcaster'.");
        return;
      }

      const twitchAuthUrl = getAuthUrl(type);
      res.writeHead(302, { Location: twitchAuthUrl });
      res.end();
      return;
    }

    if (pathname === '/auth/callback') {
      const code = parsedUrl.query.code;
      const state = parsedUrl.query.state;
      const error = parsedUrl.query.error;
      const errorDescription = parsedUrl.query.error_description;

      if (error) {
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<h1>Erreur Twitch</h1><p>${error}: ${errorDescription}</p><a href="/">Retour</a>`);
        return;
      }

      if (!code || !state) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Paramètres code ou state manquants dans le retour Twitch.');
        return;
      }

      const tokenData = await exchangeCodeForTokens(code);
      const validateData = await validateToken(tokenData.access_token);

      const userTokenPayload = {
        userId: validateData.user_id,
        userName: validateData.login,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresIn: tokenData.expires_in,
        obtainmentTimestamp: Date.now(),
        scope: tokenData.scope
      };

      if (state === 'bot') {
        tokens.bot = userTokenPayload;
        console.log(`\n✅ Compte BOT connecté : @${validateData.login} (ID: ${validateData.user_id})`);
      } else if (state === 'broadcaster') {
        tokens.broadcaster = userTokenPayload;
        console.log(`\n✅ Compte BROADCASTER connecté : @${validateData.login} (ID: ${validateData.user_id})`);
      }

      saveTokens(tokens);

      const msg = `Le compte <strong>@${validateData.login}</strong> (${state === 'bot' ? 'Bot' : 'Streamer'}) a été associé avec succès !`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderHtml(tokens, msg));

      if (tokens.bot?.accessToken && tokens.broadcaster?.accessToken) {
        console.log('\n======================================================');
        console.log('🎉 TOUS LES COMPTES SONT CONNECTÉS AVEC SUCCÈS !');
        console.log('Vous pouvez quitter ce serveur (Ctrl+C) et lancer : npm start');
        console.log('======================================================\n');
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Page non trouvée');
  } catch (err) {
    console.error('Erreur durant le processus OAuth:', err);
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<h1>Erreur Serveur</h1><p>${err.message}</p><a href="/">Retour</a>`);
  }
});

server.listen(CONFIG.port, () => {
  console.log('======================================================');
  console.log(`🌐 SERVEUR D'AUTHENTIFICATION TWITCH DÉMARRÉ`);
  console.log(`Rendez-vous sur : http://localhost:${CONFIG.port}`);
  console.log('======================================================');
  console.log('1. Ouvrez http://localhost:' + CONFIG.port + ' dans votre navigateur');
  console.log('2. Cliquez sur "Connecter le Bot" en étant connecté avec le compte Twitch TWITCHBOT');
  console.log('3. Cliquez sur "Connecter le Streamer" en étant connecté avec le compte Twitch @' + CONFIG.broadcasterChannel);
  console.log('======================================================\n');
});

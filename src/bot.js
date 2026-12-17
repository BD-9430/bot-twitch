import { ApiClient } from '@twurple/api';
import { CONFIG } from './config.js';
import { loadTokens } from './storage.js';
import { createAuthProvider } from './auth.js';
import { createChatClient, sendMessage, stopChat } from './chat.js';
import { createEventSubListener, stopEventSub } from './eventsub.js';
import { startTimers, stopTimers } from './timers.js';

async function main() {
  console.log('\n======================================================');
  console.log('🤖 DÉMARRAGE D\'TWITCHBOT POUR TWITCH');
  console.log('======================================================\n');

  if (!CONFIG.clientId || !CONFIG.clientSecret || CONFIG.clientId === 'votre_client_id_ici') {
    console.error('❌ ERREUR : Identifiants Twitch manquants dans le fichier .env !');
    console.error('Veuillez renseigner TWITCH_CLIENT_ID et TWITCH_CLIENT_SECRET.');
    process.exit(1);
  }

  const tokens = loadTokens();
  if (!tokens || !tokens.bot?.accessToken) {
    console.error('❌ ERREUR : Tokens d\'authentification introuvables !');
    console.error('Veuillez exécuter la commande suivante pour autoriser le bot et le streamer :');
    console.error('\n   npm run auth\n');
    process.exit(1);
  }

  try {
    console.log('[INIT] Initialisation du fournisseur d\'authentification...');
    const authProvider = await createAuthProvider();

    const apiClient = new ApiClient({ authProvider });

    console.log('[INIT] Récupération des profils Twitch...');
    const botUser = await apiClient.users.getUserById(tokens.bot.userId);
    const broadcasterUser = tokens.broadcaster 
      ? await apiClient.users.getUserById(tokens.broadcaster.userId)
      : await apiClient.users.getUserByName(CONFIG.broadcasterChannel);

    console.log(`[INIT] ✅ Bot identifié : @${botUser?.displayName || CONFIG.botUsername} (ID: ${tokens.bot.userId})`);
    if (broadcasterUser) {
      console.log(`[INIT] ✅ Chaîne cible : @${broadcasterUser.displayName} (ID: ${broadcasterUser.id})`);
    }

    console.log('\n--- STATUT DÉCLARATION BOT AUPRÈS DE TWITCH ---');
    console.log('🔹 Scopes bot enregistrés   : user:bot, user:write:chat, user:read:chat, moderator:manage:announcements');
    console.log('🔹 Scopes chaîne enregistrés : channel:bot, channel:read:ads, moderator:read:followers, moderator:manage:announcements');
    console.log('🔹 API utilisée pour le chat : Helix Send Chat Message (badge officiel "Chat Bot")');
    console.log('🔹 API utilisée pour les annonces : Helix Send Chat Announcement (/announce)');
    console.log('-------------------------------------------------\n');

    console.log(`[CHAT] Connexion au chat de la chaîne @${CONFIG.broadcasterChannel}...`);
    await createChatClient(authProvider, apiClient);

    if (tokens.broadcaster) {
      console.log('[EVENTSUB] Initialisation des alertes temps réel EventSub WebSocket...');
      await createEventSubListener(apiClient);
    } else {
      console.warn('[EVENTSUB] ⚠️ Compte streamer non connecté. Lancez "npm run auth" pour activer les alertes live/pubs/follows.');
    }

    startTimers(CONFIG.broadcasterChannel);

    setTimeout(async () => {
      try {
        await sendMessage(CONFIG.broadcasterChannel, "Re ! Je me suis endormi NotLikeThis");
        console.log(`[CHAT] 💬 Message de réveil envoyé : "Re ! Je me suis endormi NotLikeThis"`);
      } catch (err) {
        console.warn(`[CHAT] ⚠️ Impossible d'envoyer le message de réveil :`, err.message);
      }
    }, 1500);

    console.log('\n======================================================');
    console.log(`✨ TWITCHBOT est EN LIGNE et opérationnel sur #${CONFIG.broadcasterChannel} !`);
    console.log('======================================================');
    console.log('Commandes disponibles dans le chat :');
    console.log(' - @TWITCHBOT                     -> Répond la description officielle');
    console.log(' - !fc [pseudo]                 -> Vérifier le follow et son ancienneté');
    console.log(' - !myuptime                    -> Voir son temps de visionnage sur le live');
    console.log(' - !uptime                      -> Voir depuis quand le stream est en ligne');
    console.log(' - !game [jeu]                  -> Afficher ou modifier le jeu du stream');
    console.log(' - !title [titre]               -> Afficher ou modifier le titre du stream');
    console.log(' - !accountage [pseudo]         -> Afficher l\'âge du compte Twitch');
    console.log(' - !so <pseudo>                 -> Envoyer un shoutout pour un créateur');
    console.log(' - !lurk / !unlurk              -> Signaler son passage en mode lurk / retour');
    console.log(' - !roll [max]                  -> Tirer un nombre aléatoire');
    console.log(' - !testad [durée]              -> Tester l\'annonce de début et fin de pub');
    console.log(' - !cmd add/remove/edit/list    -> Gérer les commandes personnalisées');
    console.log(' - !timers add/remove/edit/list -> Gérer les messages automatiques');
    console.log('======================================================\n');

  } catch (error) {
    console.error('❌ Erreur critique lors du démarrage d\'TWITCHBOT :', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  console.log('\nArrêt d\'TWITCHBOT en cours...');
  stopTimers();
  stopChat();
  stopEventSub();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nArrêt d\'TWITCHBOT en cours...');
  stopTimers();
  stopChat();
  stopEventSub();
  process.exit(0);
});

main();

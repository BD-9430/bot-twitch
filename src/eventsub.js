import { EventSubWsListener } from '@twurple/eventsub-ws';
import { CONFIG } from './config.js';
import { sendMessage, sendAnnouncement } from './messenger.js';
import { loadTokens } from './storage.js';
import { trackSub, trackBits, trackRaid } from './modules/top.js';

let eventSubListenerInstance = null;
let adEndTimeoutHandle = null;

export function stopEventSub() {
  if (adEndTimeoutHandle) {
    clearTimeout(adEndTimeoutHandle);
    adEndTimeoutHandle = null;
  }
  if (eventSubListenerInstance) {
    try {
      eventSubListenerInstance.stop();
    } catch (e) {
    }
    eventSubListenerInstance = null;
  }
}

export async function createEventSubListener(apiClient) {
  const tokens = loadTokens();

  if (!tokens?.broadcaster) {
    console.warn('[EVENTSUB] ⚠️ Compte broadcaster absent des tokens. Les alertes EventSub sont désactivées.');
    return null;
  }

  const broadcasterId = tokens.broadcaster.userId;

  const listener = new EventSubWsListener({ apiClient });

  listener.onUserSocketReady((userId, sessionId) => {
    console.log(`[EVENTSUB] 🔌 Socket EventSub connecté et prêt (Session: ${sessionId})`);
  });

  listener.onUserSocketDisconnect((userId, error) => {
    if (error) {
      console.warn(`[EVENTSUB] ⚠️ Déconnexion EventSub : ${error.message}. Reconnexion automatique...`);
    } else {
      console.log(`[EVENTSUB] Déconnexion propre de la session EventSub.`);
    }
  });

  try {
    listener.onStreamOnline(broadcasterId, async (event) => {
      console.log(`[EVENTSUB] 🔴 DÉBUT DE LIVE détecté pour ${event.broadcasterDisplayName} !`);
      const announcement = `🔴 LIVE IS LIVE !! BONJOIR EVERYONE !!`;
      await sendMessage(CONFIG.broadcasterChannel, announcement);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Début de live (stream.online)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement début de live :`, err.message);
  }

  try {
    listener.onChannelAdBreakBegin(broadcasterId, async (event) => {
      const duration = event.durationSeconds || 30;
      console.log(`[EVENTSUB] 📢 COUPURE PUB détectée (${duration}s)`);

      const adStartMessage = `📢 Pause PUB en cours (${duration}s). Profitez-en pour vous étirer ou boire un coup ! ☕💧`;
      await sendAnnouncement(CONFIG.broadcasterChannel, adStartMessage, 'primary');

      if (adEndTimeoutHandle) {
        clearTimeout(adEndTimeoutHandle);
      }

      adEndTimeoutHandle = setTimeout(async () => {
        try {
          console.log(`[EVENTSUB] ✅ FIN DE PUB : ${duration}s écoulées`);
          const adEndMessage = `✅ La pause PUB terminée ! Bon retour sur le live ! 🎉✨`;
          await sendAnnouncement(CONFIG.broadcasterChannel, adEndMessage, 'primary');
        } catch (endErr) {
          console.error(`[EVENTSUB] ❌ Erreur lors de l'annonce de fin de pub :`, endErr.message);
        } finally {
          adEndTimeoutHandle = null;
        }
      }, duration * 1000);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Coupures publicitaires (channel.ad_break.begin)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement coupures pubs :`, err.message);
  }

  try {
    listener.onChannelFollow(broadcasterId, broadcasterId, async (event) => {
      console.log(`[EVENTSUB] 💜 NOUVEAU FOLLOW : @${event.userDisplayName}`);
      const followMessage = `💜 Bienvenue dans la communauté @${event.userDisplayName} ! Merci pour le follow ! 💜`;
      await sendMessage(CONFIG.broadcasterChannel, followMessage);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Nouveaux follows (channel.follow)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement nouveaux follows :`, err.message);
  }

  try {
    listener.onChannelSubscription(broadcasterId, async (event) => {
      const username = event.userName;
      const displayName = event.userDisplayName;
      console.log(`[EVENTSUB] ⭐ NOUVEAU SUB : @${displayName} (${event.tier})`);
      trackSub(username, displayName);
      const subMessage = `⭐ @${displayName} vient de s'abonner à la chaîne ! Merci pour le sub ! 💜`;
      await sendMessage(CONFIG.broadcasterChannel, subMessage);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Subs (channel.subscribe)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement subs :`, err.message);
  }

  try {
    listener.onChannelSubscriptionGift(broadcasterId, async (event) => {
      const username = event.gifterName;
      const displayName = event.gifterDisplayName;
      const count = event.amount || 1;
      console.log(`[EVENTSUB] 🎁 GIFT SUBS : @${displayName} offre ${count} sub(s)`);
      trackSub(username, displayName, count);
      const giftMsg = `🎁 @${displayName} vient d'offrir ${count} abonnement(s) ! Quelle générosité ! 💜`;
      await sendMessage(CONFIG.broadcasterChannel, giftMsg);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Gift subs (channel.subscription.gift)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement gift subs :`, err.message);
  }

  try {
    listener.onChannelCheer(broadcasterId, async (event) => {
      const username = event.userName || 'anonymous';
      const displayName = event.userDisplayName || 'Anonyme';
      const bits = event.bits;
      console.log(`[EVENTSUB] 💎 BITS : @${displayName} envoie ${bits} bits`);
      if (event.userName) {
        trackBits(username, displayName, bits);
      }
      const cheerMsg = `💎 @${displayName} vient d'envoyer ${bits} bits ! Merci pour le cheer ! 🔥`;
      await sendMessage(CONFIG.broadcasterChannel, cheerMsg);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Bits (channel.cheer)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement bits :`, err.message);
  }

  try {
    listener.onChannelRaidTo(broadcasterId, async (event) => {
      const username = event.raidingBroadcasterName;
      const displayName = event.raidingBroadcasterDisplayName;
      const viewers = event.viewers;
      console.log(`[EVENTSUB] 🚀 RAID : @${displayName} raid avec ${viewers} viewers`);
      trackRaid(username, displayName, viewers);
      const raidMsg = `🚀 @${displayName} raid la chaîne avec ${viewers} viewers ! Bienvenue à tous ! 🎉`;
      await sendMessage(CONFIG.broadcasterChannel, raidMsg);
    });
    console.log(`[EVENTSUB] 🟢 Abonnement actif : Raids entrants (channel.raid)`);
  } catch (err) {
    console.error(`[EVENTSUB] ❌ Erreur abonnement raids :`, err.message);
  }

  listener.start();
  eventSubListenerInstance = listener;
  return listener;
}

export function getEventSubListener() {
  return eventSubListenerInstance;
}

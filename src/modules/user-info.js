import { sendMessage } from '../messenger.js';
import { formatTimeAgo } from '../utils.js';

export async function handleAccountAgeCommand(channel, parts, callerName, callerUserId, messageId, { apiClient }) {
  if (!apiClient) {
    await sendMessage(channel, `⚠️ Service Twitch API indisponible.`, messageId);
    return;
  }

  const targetArg = parts[1]?.trim().replace(/^@/, '').toLowerCase();
  const isSelf = !targetArg || targetArg === callerName.toLowerCase();
  const usernameToQuery = isSelf ? callerName.toLowerCase() : targetArg;

  try {
    const userObj = await apiClient.users.getUserByName(usernameToQuery);
    if (!userObj) {
      await sendMessage(channel, `⚠️ Utilisateur @${usernameToQuery} introuvable sur Twitch.`, messageId);
      return;
    }

    const creationDate = userObj.creationDate;
    const formattedDate = creationDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const timeAgo = formatTimeAgo(creationDate);

    if (isSelf) {
      await sendMessage(channel, `🎂 @${callerName}, ton compte Twitch a été créé le ${formattedDate} (${timeAgo}) !`, messageId);
    } else {
      await sendMessage(channel, `🎂 Le compte Twitch de @${userObj.displayName} a été créé le ${formattedDate} (${timeAgo}) !`, messageId);
    }
  } catch (err) {
    console.warn(`[USER] Erreur lors de !accountage :`, err.message);
    await sendMessage(channel, `⚠️ Impossible de récupérer l'ancienneté du compte.`, messageId);
  }
}

export async function handleShoutoutCommand(channel, parts, isModOrBroadcaster, callerName, messageId, { apiClient, broadcasterUserId }) {
  if (!isModOrBroadcaster) {
    await sendMessage(channel, `⛔ Seuls les modérateurs et le streamer peuvent utiliser la commande !so.`, messageId);
    return;
  }

  const targetArg = parts[1]?.trim().replace(/^@/, '');
  if (!targetArg) {
    await sendMessage(channel, `💡 Utilisation : !so <pseudo>`, messageId);
    return;
  }

  try {
    let targetUser = null;
    if (apiClient) {
      targetUser = await apiClient.users.getUserByName(targetArg.toLowerCase());
    }

    const targetDisplayName = targetUser ? targetUser.displayName : targetArg;
    const targetLogin = targetUser ? targetUser.name : targetArg.toLowerCase();

    await sendMessage(channel, `📢 Allez donner de la force et suivre la chaîne de @${targetDisplayName} : https://twitch.tv/${targetLogin} ! 💜`);

    if (apiClient && broadcasterUserId && targetUser) {
      try {
        await apiClient.asUser(broadcasterUserId, async ctx => {
          await ctx.chat.shoutoutUser(broadcasterUserId, targetUser.id);
        });
      } catch (soErr) {
      }
    }
  } catch (err) {
    console.warn(`[USER] Erreur shoutout :`, err.message);
    await sendMessage(channel, `📢 Allez suivre @${targetArg} sur https://twitch.tv/${targetArg.toLowerCase()} ! 💜`);
  }
}

export async function handleRollCommand(channel, parts, callerName, messageId) {
  let max = 100;
  if (parts[1]) {
    const parsed = parseInt(parts[1], 10);
    if (!isNaN(parsed) && parsed > 1) {
      max = Math.min(parsed, 1000000);
    }
  }
  const result = Math.floor(Math.random() * max) + 1;
  await sendMessage(channel, `🎲 @${callerName} a lancé un dé (1-${max}) et a obtenu : ${result} !`, messageId);
}

export async function handleLurkCommand(channel, callerName, messageId) {
  await sendMessage(channel, `👁️ @${callerName} passe en mode lurk ! Merci pour ton soutien dans l'ombre et bon visionnage ! ✨`, messageId);
}

export async function handleUnlurkCommand(channel, callerName, messageId) {
  await sendMessage(channel, `👋 @${callerName} est de retour dans le tchat ! Bon retour parmi nous ! 🎉`, messageId);
}

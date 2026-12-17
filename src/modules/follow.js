import { CONFIG } from '../config.js';
import { sendMessage } from '../messenger.js';
import { formatTimeAgo } from '../utils.js';

export async function handleFollowCheckCommand(channel, parts, callerName, callerUserId, messageId, { apiClient, broadcasterUserId }) {
  const broadcasterName = CONFIG.broadcasterChannel;

  if (!apiClient || !broadcasterUserId) {
    await sendMessage(channel, `⚠️ Service Twitch API indisponible pour le moment.`, messageId);
    return;
  }

  const targetArg = parts[1]?.trim().replace(/^@/, '').toLowerCase();
  const isSelf = !targetArg || targetArg === callerName.toLowerCase();

  if (targetArg === broadcasterName.toLowerCase()) {
    await sendMessage(channel, `👑 @${callerName}, @${broadcasterName} est le diffuseur de cette chaîne !`, messageId);
    return;
  }

  let targetUserId = callerUserId;
  let targetDisplayName = callerName;

  if (!isSelf) {
    try {
      const userObj = await apiClient.users.getUserByName(targetArg);
      if (!userObj) {
        await sendMessage(channel, `⚠️ Utilisateur @${targetArg} introuvable sur Twitch.`, messageId);
        return;
      }
      targetUserId = userObj.id;
      targetDisplayName = userObj.displayName;
    } catch (err) {
      await sendMessage(channel, `⚠️ Erreur lors de la recherche du profil @${targetArg}.`, messageId);
      return;
    }
  }

  if (isSelf && (callerUserId === broadcasterUserId || callerName.toLowerCase() === broadcasterName.toLowerCase())) {
    await sendMessage(channel, `👑 @${callerName}, tu es le diffuseur de cette chaîne !`, messageId);
    return;
  }

  try {
    const followers = await apiClient.asUser(broadcasterUserId, async (ctx) => {
      return await ctx.channels.getChannelFollowers(broadcasterUserId, targetUserId);
    });

    if (followers.data && followers.data.length > 0) {
      const followDate = followers.data[0].followDate;
      const formattedDate = followDate.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      const timeAgo = formatTimeAgo(followDate);

      if (isSelf) {
        await sendMessage(channel, `💜 @${callerName}, tu suis @${broadcasterName} depuis le ${formattedDate} (${timeAgo}) ! Merci pour ta fidélité ! ✨`, messageId);
      } else {
        await sendMessage(channel, `💜 @${targetDisplayName} suit @${broadcasterName} depuis le ${formattedDate} (${timeAgo}) !`, messageId);
      }
    } else {
      if (isSelf) {
        await sendMessage(channel, `💔 @${callerName}, tu ne suis pas encore la chaîne @${broadcasterName}. Clique sur le bouton Suivre pour ne rien rater ! 💜`, messageId);
      } else {
        await sendMessage(channel, `💔 @${targetDisplayName} ne suit pas encore la chaîne @${broadcasterName}.`, messageId);
      }
    }
  } catch (err) {
    console.error(`[FOLLOW] Erreur lors du follow check :`, err.message);
    await sendMessage(channel, `⚠️ Impossible de vérifier le follow actuellement (${err.message}).`, messageId);
  }
}

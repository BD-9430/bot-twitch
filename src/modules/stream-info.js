import { CONFIG } from '../config.js';
import { sendMessage } from '../messenger.js';
import { formatDurationDetailed } from '../utils.js';

export async function handleMyUptimeCommand(channel, user, displayName, messageId, { apiClient, broadcasterUserId, getViewerSession }) {
  const session = getViewerSession(user);
  const now = Date.now();
  const sessionStartTime = session ? session.joinTime : now;

  let streamUptime = null;
  let isLive = false;

  if (apiClient && broadcasterUserId) {
    try {
      const stream = await apiClient.streams.getStreamByUserId(broadcasterUserId);
      if (stream) {
        isLive = true;
        const streamStartTime = stream.startDate.getTime();
        const effectiveStart = Math.max(sessionStartTime, streamStartTime);
        streamUptime = now - effectiveStart;
      }
    } catch (e) {
      console.warn(`[STREAM] Impossible de récupérer le statut du live pour !myuptime :`, e.message);
    }
  }

  if (isLive && streamUptime !== null) {
    const formattedTime = formatDurationDetailed(streamUptime);
    await sendMessage(channel, `⏱️ @${displayName}, tu es présent sur le live depuis ${formattedTime} ! Merci d'être là ! 💜`, messageId);
  } else {
    const chatDuration = formatDurationDetailed(now - sessionStartTime);
    await sendMessage(channel, `⏱️ @${displayName}, le live est actuellement hors-ligne, mais tu es connecté au tchat depuis ${chatDuration} ! 💤`, messageId);
  }
}

export async function handleUptimeCommand(channel, callerName, messageId, { apiClient, broadcasterUserId }) {
  if (!apiClient || !broadcasterUserId) {
    await sendMessage(channel, `⚠️ Service Twitch API indisponible.`, messageId);
    return;
  }

  try {
    const stream = await apiClient.streams.getStreamByUserId(broadcasterUserId);
    if (!stream) {
      await sendMessage(channel, `💤 @${callerName}, la chaîne @${CONFIG.broadcasterChannel} est actuellement hors-ligne.`, messageId);
    } else {
      const uptimeMs = Date.now() - stream.startDate.getTime();
      const formattedTime = formatDurationDetailed(uptimeMs);
      await sendMessage(channel, `🔴 @${callerName}, @${CONFIG.broadcasterChannel} est en direct depuis ${formattedTime} !`, messageId);
    }
  } catch (err) {
    console.warn(`[STREAM] Erreur lors de la récupération de l'uptime :`, err.message);
    await sendMessage(channel, `⚠️ Impossible de récupérer l'uptime actuellement.`, messageId);
  }
}

export async function handleGameCommand(channel, parts, isModOrBroadcaster, messageId, { apiClient, broadcasterUserId }) {
  if (!apiClient || !broadcasterUserId) {
    await sendMessage(channel, `⚠️ Service Twitch API indisponible.`, messageId);
    return;
  }

  if (parts.length > 1 && isModOrBroadcaster) {
    const query = parts.slice(1).join(' ').trim();
    try {
      const game = await apiClient.games.getGameByName(query);
      if (!game) {
        await sendMessage(channel, `⚠️ Jeu ou catégorie "${query}" introuvable sur Twitch.`, messageId);
        return;
      }
      await apiClient.asUser(broadcasterUserId, async ctx => {
        await ctx.channels.updateChannelInfo(broadcasterUserId, { gameId: game.id });
      });
      await sendMessage(channel, `🎮 Catégorie du stream mise à jour : "${game.name}" !`, messageId);
      return;
    } catch (err) {
      console.warn(`[STREAM] Erreur changement de jeu :`, err.message);
      await sendMessage(channel, `⚠️ Impossible de modifier la catégorie (${err.message}).`, messageId);
      return;
    }
  }

  try {
    const channelInfo = await apiClient.channels.getChannelInfoById(broadcasterUserId);
    const gameName = channelInfo?.gameName || 'Aucune catégorie';
    await sendMessage(channel, `🎮 Catégorie actuelle du live : ${gameName}`, messageId);
  } catch (err) {
    await sendMessage(channel, `⚠️ Impossible de récupérer la catégorie actuelle.`, messageId);
  }
}

export async function handleTitleCommand(channel, parts, isModOrBroadcaster, messageId, { apiClient, broadcasterUserId }) {
  if (!apiClient || !broadcasterUserId) {
    await sendMessage(channel, `⚠️ Service Twitch API indisponible.`, messageId);
    return;
  }

  if (parts.length > 1 && isModOrBroadcaster) {
    const newTitle = parts.slice(1).join(' ').trim();
    try {
      await apiClient.asUser(broadcasterUserId, async ctx => {
        await ctx.channels.updateChannelInfo(broadcasterUserId, { title: newTitle });
      });
      await sendMessage(channel, `📺 Titre du stream mis à jour : "${newTitle}" !`, messageId);
      return;
    } catch (err) {
      console.warn(`[STREAM] Erreur changement de titre :`, err.message);
      await sendMessage(channel, `⚠️ Impossible de modifier le titre (${err.message}).`, messageId);
      return;
    }
  }

  try {
    const channelInfo = await apiClient.channels.getChannelInfoById(broadcasterUserId);
    const title = channelInfo?.title || 'Aucun titre';
    await sendMessage(channel, `📺 Titre actuel du live : "${title}"`, messageId);
  } catch (err) {
    await sendMessage(channel, `⚠️ Impossible de récupérer le titre actuel.`, messageId);
  }
}

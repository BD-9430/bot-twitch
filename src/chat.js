import { ChatClient } from '@twurple/chat';
import { CONFIG } from './config.js';
import { loadCommands, loadTokens } from './storage.js';
import { incrementMessageCounter } from './timers.js';
import { registerMessenger } from './messenger.js';
import { handleFollowCheckCommand } from './modules/follow.js';
import { handleMyUptimeCommand, handleUptimeCommand, handleGameCommand, handleTitleCommand } from './modules/stream-info.js';
import { handleAccountAgeCommand, handleShoutoutCommand, handleRollCommand, handleLurkCommand, handleUnlurkCommand } from './modules/user-info.js';
import { handleCmdCommand } from './modules/commands.js';
import { handleTimersCommand } from './modules/timers-cmd.js';
import { trackMessage, batchTrackWatchTime, handleTopCommand, isIgnoredUser } from './modules/top.js';

const WATCH_TIME_INTERVAL_MINUTES = 5;

let chatClientInstance = null;
let apiClientInstance = null;
let broadcasterUserId = null;
let botUserId = null;
let watchTimeIntervalHandle = null;

const viewerSessions = new Map();

export function recordViewerSession(username, displayName = null) {
  if (!username || isIgnoredUser(username)) return;
  const lower = username.toLowerCase();
  const now = Date.now();
  if (!viewerSessions.has(lower)) {
    viewerSessions.set(lower, { displayName: displayName || username, joinTime: now, lastActive: now, lastMessageTime: null });
  } else {
    const session = viewerSessions.get(lower);
    session.lastActive = now;
    if (displayName) session.displayName = displayName;
  }
}

function recordMessageTime(username) {
  const lower = username.toLowerCase();
  const session = viewerSessions.get(lower);
  if (session) {
    session.lastMessageTime = Date.now();
  }
}

export function getViewerSession(username) {
  if (!username) return null;
  return viewerSessions.get(username.toLowerCase()) || null;
}

setInterval(() => {
  const sessionCutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [u, session] of viewerSessions.entries()) {
    if (session.lastActive < sessionCutoff) {
      viewerSessions.delete(u);
    }
  }
}, 3600000).unref();

export async function sendAnnouncement(channelName, text, color = 'primary') {
  const targetChannel = channelName.toLowerCase().replace(/^@/, '');
  const tokens = loadTokens();

  if (apiClientInstance) {
    const bId = broadcasterUserId || tokens?.broadcaster?.userId;
    const botId = botUserId || tokens?.bot?.userId;

    if (botId && bId) {
      try {
        await apiClientInstance.asUser(botId, async (ctx) => {
          await ctx.chat.sendAnnouncement(bId, {
            message: text,
            color: color || 'primary'
          });
        });
        console.log(`[ANNOUNCE] 📢 Annonce envoyée via Bot : "${text}"`);
        return;
      } catch (botErr) {
        console.warn(`[ANNOUNCE] Échec via Bot (${botErr.message}), tentative via Streamer...`);
      }
    }

    if (bId) {
      try {
        await apiClientInstance.asUser(bId, async (ctx) => {
          await ctx.chat.sendAnnouncement(bId, {
            message: text,
            color: color || 'primary'
          });
        });
        console.log(`[ANNOUNCE] 📢 Annonce envoyée via Streamer : "${text}"`);
        return;
      } catch (streamerErr) {
        console.warn(`[ANNOUNCE] Échec via Streamer (${streamerErr.message})`);
      }
    }
  }

  if (chatClientInstance) {
    try {
      await chatClientInstance.say(targetChannel, `/announce ${text}`);
      console.log(`[ANNOUNCE] 📢 Annonce transmise via IRC : "${text}"`);
      return;
    } catch (ircErr) {
      console.warn(`[ANNOUNCE] Échec IRC /announce (${ircErr.message}), bascule sur message normal...`);
    }
  }

  await sendMessage(targetChannel, text);
}

export async function sendMessage(channelName, text, replyParentMessageId = null) {
  const targetChannel = channelName.toLowerCase().replace(/^@/, '');
  const tokens = loadTokens();

  if (apiClientInstance && tokens?.bot && tokens?.broadcaster) {
    try {
      const bId = broadcasterUserId || tokens.broadcaster.userId;
      const sId = botUserId || tokens.bot.userId;

      await apiClientInstance.asUser(sId, async (ctx) => {
        await ctx.chat.sendChatMessage(bId, text, {
          replyParentMessageId: replyParentMessageId || undefined
        });
      });
      return;
    } catch (helixError) {
      console.warn(`[CHAT] Envoi Helix échoué (${helixError.message}), fallback IRC...`);
    }
  }

  if (chatClientInstance) {
    try {
      await chatClientInstance.say(targetChannel, text);
    } catch (chatError) {
      console.error(`[CHAT] Erreur envoi message :`, chatError.message);
    }
  }
}

registerMessenger(sendMessage, sendAnnouncement);

function startWatchTimeTracker() {
  if (watchTimeIntervalHandle) clearInterval(watchTimeIntervalHandle);

  const intervalMs = WATCH_TIME_INTERVAL_MINUTES * 60 * 1000;
  console.log(`[TOP] ⏱️ Tracker watch-time démarré (intervalle : ${WATCH_TIME_INTERVAL_MINUTES} min)`);

  watchTimeIntervalHandle = setInterval(() => {
    if (viewerSessions.size === 0) return;
    batchTrackWatchTime(viewerSessions, WATCH_TIME_INTERVAL_MINUTES);
  }, intervalMs);
}

export async function createChatClient(authProvider, apiClient) {
  apiClientInstance = apiClient;
  const tokens = loadTokens();

  if (tokens?.broadcaster) {
    broadcasterUserId = tokens.broadcaster.userId;
  }
  if (tokens?.bot) {
    botUserId = tokens.bot.userId;
  }

  const activeBotUsername = (tokens?.bot?.userName || CONFIG.botUsername).toLowerCase();

  const chatClient = new ChatClient({
    authProvider,
    channels: [CONFIG.broadcasterChannel],
    requestMembershipEvents: true
  });

  chatClient.onConnect(() => {
    console.log(`[CHAT] ✅ Connecté au chat Twitch`);
  });

  chatClient.onJoin((channel, user) => {
    if (user.toLowerCase() === activeBotUsername) {
      console.log(`[CHAT] 🚀 TWITCHBOT a rejoint #${channel}`);
    } else if (!isIgnoredUser(user)) {
      recordViewerSession(user);
    }
  });

  chatClient.onPart((channel, user) => {
    if (user.toLowerCase() === activeBotUsername) {
      console.log(`[CHAT] ⚠️ TWITCHBOT a quitté #${channel}`);
    }
  });

  chatClient.onMessage(async (channel, user, text, msg) => {
    const isBot = user.toLowerCase() === activeBotUsername;
    if (isBot) return;

    if (!isIgnoredUser(user)) {
      recordViewerSession(user, msg.userInfo.displayName);
      recordMessageTime(user);
      incrementMessageCounter();
      trackMessage(user, msg.userInfo.displayName);
    }

    const trimmedText = text.trim();
    const isModOrBroadcaster = msg.userInfo.isBroadcaster || msg.userInfo.isMod;
    const lowerCmd = trimmedText.split(' ')[0].toLowerCase();
    const parts = trimmedText.split(' ');

    if (trimmedText.startsWith('!timers')) {
      await handleTimersCommand(channel, trimmedText, isModOrBroadcaster, msg.id);
      return;
    }

    if (trimmedText.startsWith('!cmd')) {
      await handleCmdCommand(channel, trimmedText, isModOrBroadcaster, msg.id);
      return;
    }

    if (lowerCmd === '!commands' || lowerCmd === '!aide' || lowerCmd === '!help') {
      const commands = loadCommands();
      const customKeys = Object.keys(commands);
      const builtInList = '!top, !rank, !fc, !myuptime, !uptime, !game, !title, !accountage, !lurk, !unlurk, !roll, @TWITCHBOT';
      let msgText = `📜 Commandes spectateurs : ${builtInList}`;
      if (customKeys.length > 0) {
        msgText += ` | Personnalisées : !${customKeys.join(', !')}`;
      }
      if (isModOrBroadcaster) {
        msgText += ` | Modération : !so <pseudo>, !testad [sec], !cmd, !timers`;
      }
      await sendMessage(channel, msgText, msg.id);
      return;
    }

    const apiCtx = { apiClient: apiClientInstance, broadcasterUserId };

    if (lowerCmd === '!top' || lowerCmd === '!rank' || lowerCmd === '!classement') {
      await handleTopCommand(channel, msg.id, sendMessage, {
        parts,
        callerUsername: user,
        callerDisplayName: msg.userInfo.displayName,
        apiCtx,
        isRankOnly: lowerCmd === '!rank'
      });
      return;
    }

    if (trimmedText.startsWith('!testad')) {
      if (!isModOrBroadcaster) {
        await sendMessage(channel, `⛔ Seuls les modérateurs et le streamer peuvent tester les annonces de pub.`, msg.id);
        return;
      }
      const duration = parseInt(parts[1] || '10', 10);
      const startMsg = `📢 Pause publicitaire en cours (${duration}s). Profitez-en pour vous étirer ou boire un coup ! ☕💧`;
      await sendAnnouncement(channel, startMsg, 'primary');
      setTimeout(async () => {
        const endMsg = `✅ La pause publicitaire est terminée ! Bon retour sur le live ! 🎉✨`;
        await sendAnnouncement(channel, endMsg, 'primary');
      }, duration * 1000);
      return;
    }

    if (lowerCmd === '!fc' || lowerCmd === '!followage' || lowerCmd === '!followcheck') {
      await handleFollowCheckCommand(channel, parts, msg.userInfo.displayName, msg.userInfo.userId, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!myuptime' || lowerCmd === '!watchtime') {
      await handleMyUptimeCommand(channel, user, msg.userInfo.displayName, msg.id, { ...apiCtx, getViewerSession });
      return;
    }

    if (lowerCmd === '!uptime') {
      await handleUptimeCommand(channel, msg.userInfo.displayName, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!game' || lowerCmd === '!jeu' || lowerCmd === '!category') {
      await handleGameCommand(channel, parts, isModOrBroadcaster, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!title' || lowerCmd === '!titre') {
      await handleTitleCommand(channel, parts, isModOrBroadcaster, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!accountage' || lowerCmd === '!age') {
      await handleAccountAgeCommand(channel, parts, msg.userInfo.displayName, msg.userInfo.userId, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!so' || lowerCmd === '!shoutout') {
      await handleShoutoutCommand(channel, parts, isModOrBroadcaster, msg.userInfo.displayName, msg.id, apiCtx);
      return;
    }

    if (lowerCmd === '!roll' || lowerCmd === '!dice' || lowerCmd === '!de') {
      await handleRollCommand(channel, parts, msg.userInfo.displayName, msg.id);
      return;
    }

    if (lowerCmd === '!lurk') {
      await handleLurkCommand(channel, msg.userInfo.displayName, msg.id);
      return;
    }

    if (lowerCmd === '!unlurk') {
      await handleUnlurkCommand(channel, msg.userInfo.displayName, msg.id);
      return;
    }

    if (trimmedText.startsWith('!')) {
      const commandName = lowerCmd.slice(1);
      const commands = loadCommands();
      if (commands[commandName]) {
        await sendMessage(channel, commands[commandName]);
      }
    }
  });

  startWatchTimeTracker();

  chatClientInstance = chatClient;
  await chatClient.connect();
  return chatClient;
}

export function stopChat() {
  if (watchTimeIntervalHandle) {
    clearInterval(watchTimeIntervalHandle);
    watchTimeIntervalHandle = null;
  }
}

export function getChatClient() {
  return chatClientInstance;
}

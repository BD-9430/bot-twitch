import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CONFIG } from '../config.js';
import { loadTokens } from '../storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCORES_FILE = path.resolve(__dirname, '../../data/scores.json');

const POINTS = {
  perMessage: 2,
  perWatchMinute: 1,
  perLurkMinute: 0.3,
  perSub: 150,
  perGiftSub: 50,
  per100Bits: 10,
  perRaid: 75,
  perRaidViewer: 0.5,
};

export const VIP_THRESHOLD = 5;

const KNOWN_CHAT_BOTS = new Set([
  'streamelements',
  'streamlabs',
  'nightbot',
  'wzbot',
  'wizebot',
  'wz_bot',
  'kikettebot',
  'kikette_bot',
  'kikette',
  'fossabot',
  'moobot',
  'botisimo',
  'soundalerts',
  'creatisbot',
  'commanderroot',
  'anothertwitchbot',
  'sery_bot',
  'stay_hydrated_bot',
  'songlistbot',
  'streamcord',
  'playwithviewersbot',
  'buttsbot',
  'cozybot',
  'pretzelrocks',
  'lurxx',
  'own3d',
  'vlogex',
  'rogueconduit',
  'lanemartin',
  'dr4g0nb0t',
  'gghalatha',
  'obbybot',
  'obbywantv'
]);

export function isIgnoredUser(username) {
  if (!username) return true;
  const lower = username.toLowerCase().trim().replace(/^@/, '');
  if (KNOWN_CHAT_BOTS.has(lower)) return true;
  if (CONFIG.broadcasterChannel && lower === CONFIG.broadcasterChannel.toLowerCase()) return true;
  if (CONFIG.botUsername && lower === CONFIG.botUsername.toLowerCase()) return true;
  try {
    const tokens = loadTokens();
    if (tokens?.broadcaster?.userName && lower === tokens.broadcaster.userName.toLowerCase()) return true;
    if (tokens?.bot?.userName && lower === tokens.bot.userName.toLowerCase()) return true;
  } catch (e) {
  }
  return false;
}

let cachedFollowerCount = 147;
let lastFollowerFetch = 0;

export async function fetchTotalFollowers(apiClient, broadcasterUserId) {
  const now = Date.now();
  if (now - lastFollowerFetch < 5 * 60 * 1000 && cachedFollowerCount > 0) {
    return cachedFollowerCount;
  }
  if (!apiClient || !broadcasterUserId) {
    return cachedFollowerCount;
  }
  try {
    const res = await apiClient.asUser(broadcasterUserId, async (ctx) => {
      return await ctx.channels.getChannelFollowers(broadcasterUserId);
    });
    if (res && typeof res.total === 'number') {
      cachedFollowerCount = res.total;
      lastFollowerFetch = now;
    }
  } catch (err) {
    console.warn(`[TOP] Note : Utilisation du compte followers en cache (${cachedFollowerCount}) - ${err.message}`);
  }
  return cachedFollowerCount;
}

export function setCachedFollowerCount(count) {
  if (typeof count === 'number' && count > 0) {
    cachedFollowerCount = count;
  }
}

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function loadScores() {
  try {
    if (fs.existsSync(SCORES_FILE)) {
      const data = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf-8'));
      let changed = false;
      for (const key of Object.keys(data.viewers || {})) {
        if (isIgnoredUser(key)) {
          delete data.viewers[key];
          changed = true;
        }
      }
      if (changed) saveScores(data);
      return data;
    }
  } catch (e) {
    console.error('[TOP] Erreur lecture scores.json :', e.message);
  }
  return { month: getCurrentMonth(), viewers: {}, vipList: [] };
}

function saveScores(data) {
  try {
    const dir = path.dirname(SCORES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SCORES_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('[TOP] Erreur sauvegarde scores.json :', e.message);
  }
}

function checkMonthlyReset() {
  const data = loadScores();
  const current = getCurrentMonth();
  if (data.month !== current) {
    console.log(`\n[TOP] 🔄 Nouveau mois détecté (${current}). Remise à zéro des scores mensuels.`);
    console.log(`[TOP] 📦 Sauvegarde des données de ${data.month} terminée.`);
    const newData = { month: current, viewers: {}, vipList: data.vipList || [] };
    saveScores(newData);
    return newData;
  }
  return data;
}

function getOrCreate(data, username, displayName) {
  if (isIgnoredUser(username)) return null;
  const key = username.toLowerCase();
  if (!data.viewers[key]) {
    data.viewers[key] = {
      username: key,
      displayName: displayName || username,
      messages: 0,
      watchMinutes: 0,
      lurkMinutes: 0,
      subs: 0,
      giftSubs: 0,
      bits: 0,
      raids: 0,
      raidViewers: 0,
    };
  } else if (displayName) {
    data.viewers[key].displayName = displayName;
  }
  return data.viewers[key];
}

function calculateScore(viewer) {
  return Math.round(
    viewer.messages * POINTS.perMessage +
    viewer.watchMinutes * POINTS.perWatchMinute +
    viewer.lurkMinutes * POINTS.perLurkMinute +
    viewer.subs * POINTS.perSub +
    viewer.giftSubs * POINTS.perGiftSub +
    (viewer.bits / 100) * POINTS.per100Bits +
    viewer.raids * POINTS.perRaid +
    viewer.raidViewers * POINTS.perRaidViewer
  );
}

export function getSortedViewers() {
  const data = checkMonthlyReset();
  return Object.values(data.viewers)
    .filter(v => !isIgnoredUser(v.username))
    .map(v => ({ ...v, score: calculateScore(v) }))
    .sort((a, b) => b.score - a.score);
}

export function getViewerRank(username, sortedViewers, totalFollowers) {
  const maxRank = Math.max(1, totalFollowers);
  const lower = username.toLowerCase().trim().replace(/^@/, '');
  const index = sortedViewers.findIndex(v => v.username === lower);
  if (index === -1) {
    return { rank: maxRank, score: 0 };
  }
  const score = sortedViewers[index].score;
  if (score <= 0) {
    return { rank: maxRank, score: 0 };
  }
  const rank = Math.min(index + 1, maxRank);
  return { rank, score };
}

export function trackMessage(username, displayName) {
  if (isIgnoredUser(username)) return;
  const data = checkMonthlyReset();
  const viewer = getOrCreate(data, username, displayName);
  if (!viewer) return;
  viewer.messages++;
  saveScores(data);
}

export function batchTrackWatchTime(activeSessions, intervalMinutes) {
  if (activeSessions.size === 0) return;
  const data = checkMonthlyReset();
  const cutoff = Date.now() - intervalMinutes * 60 * 1000 * 1.5;
  for (const [username, session] of activeSessions.entries()) {
    if (isIgnoredUser(username)) continue;
    const viewer = getOrCreate(data, username, session.displayName);
    if (!viewer) continue;
    const isActive = session.lastMessageTime && session.lastMessageTime > cutoff;
    if (isActive) {
      viewer.watchMinutes += intervalMinutes;
    } else {
      viewer.lurkMinutes += intervalMinutes;
    }
  }
  saveScores(data);
}

export function trackSub(username, displayName, giftCount = 0) {
  if (isIgnoredUser(username)) return;
  const data = checkMonthlyReset();
  const viewer = getOrCreate(data, username, displayName);
  if (!viewer) return;
  if (giftCount > 0) {
    viewer.giftSubs += giftCount;
  } else {
    viewer.subs++;
  }
  saveScores(data);
}

export function trackBits(username, displayName, amount) {
  if (isIgnoredUser(username)) return;
  const data = checkMonthlyReset();
  const viewer = getOrCreate(data, username, displayName);
  if (!viewer) return;
  viewer.bits += amount;
  saveScores(data);
}

export function trackRaid(username, displayName, viewerCount) {
  if (isIgnoredUser(username)) return;
  const data = checkMonthlyReset();
  const viewer = getOrCreate(data, username, displayName);
  if (!viewer) return;
  viewer.raids++;
  viewer.raidViewers += viewerCount || 0;
  saveScores(data);
}

export function updateVipList(usernames) {
  const data = loadScores();
  data.vipList = usernames.map(u => u.toLowerCase());
  saveScores(data);
}

export async function handleTopCommand(channel, messageId, sendMessageFn, options = {}) {
  const { parts = [], callerUsername = null, callerDisplayName = null, apiCtx = null, isRankOnly = false } = options;
  const totalFollowers = await fetchTotalFollowers(apiCtx?.apiClient, apiCtx?.broadcasterUserId);
  const data = checkMonthlyReset();
  const sorted = getSortedViewers();

  const targetArg = parts[1]?.trim().replace(/^@/, '').toLowerCase();

  if (isRankOnly || targetArg) {
    const targetUser = targetArg || callerUsername;
    const targetDisplay = targetArg || callerDisplayName || targetUser;

    if (!targetUser) {
      await sendMessageFn(channel, `⚠️ Précise un utilisateur ou tape !rank pour voir ton rang.`, messageId);
      return;
    }

    if (isIgnoredUser(targetUser)) {
      await sendMessageFn(channel, `⛔ @${targetDisplay} est un bot ou le diffuseur et ne participe pas au classement.`, messageId);
      return;
    }

    const { rank, score } = getViewerRank(targetUser, sorted, totalFollowers);
    const isSelf = !targetArg || targetArg === (callerUsername || '').toLowerCase();

    if (score > 0) {
      if (isSelf) {
        await sendMessageFn(channel, `🏆 @${callerDisplayName || targetDisplay}, tu es Rang ${rank}/${totalFollowers} avec ${score} pts ce mois-ci ! ✨`, messageId);
      } else {
        await sendMessageFn(channel, `🏆 @${targetDisplay} est Rang ${rank}/${totalFollowers} avec ${score} pts ce mois-ci ! ✨`, messageId);
      }
    } else {
      if (isSelf) {
        await sendMessageFn(channel, `🏆 @${callerDisplayName || targetDisplay}, tu es au Rang ${totalFollowers}/${totalFollowers} (0 pt ce mois-ci). Sois actif sur le live pour monter dans le classement ! 🚀`, messageId);
      } else {
        await sendMessageFn(channel, `🏆 @${targetDisplay} est au Rang ${totalFollowers}/${totalFollowers} (0 pt ce mois-ci).`, messageId);
      }
    }
    return;
  }

  if (sorted.length === 0) {
    await sendMessageFn(channel, `📊 Aucune activité enregistrée pour ${data.month}. Tout le monde est actuellement au Rang ${totalFollowers}/${totalFollowers} !`, messageId);
    return;
  }

  const isBroadcasterCaller = callerUsername && (
    callerUsername.toLowerCase() === 'obbywantv' ||
    callerUsername.toLowerCase() === CONFIG.broadcasterChannel.toLowerCase()
  );

  const consoleLimit = isBroadcasterCaller ? 75 : 25;
  const consoleList = sorted.slice(0, consoleLimit);
  const top5 = sorted.slice(0, VIP_THRESHOLD);
  const top5Display = sorted.slice(0, 5);

  const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
  const chatLine = top5Display
    .map((v, i) => `${medals[i]} #${Math.min(i + 1, totalFollowers)} @${v.displayName} (${v.score}pts)`)
    .join(' | ');

  let callerSuffix = '';
  if (callerUsername && !isIgnoredUser(callerUsername)) {
    const { rank: cRank, score: cScore } = getViewerRank(callerUsername, sorted, totalFollowers);
    const inTop5 = top5Display.some(v => v.username === callerUsername.toLowerCase());
    if (inTop5) {
      callerSuffix = ` (Tu es Rang ${cRank}/${totalFollowers} !)`;
    } else {
      callerSuffix = ` | @${callerDisplayName || callerUsername}, tu es Rang ${cRank}/${totalFollowers} (${cScore}pts)`;
    }
  }

  await sendMessageFn(channel, `📊 Top ${data.month} (sur ${totalFollowers}) : ${chatLine}${callerSuffix}`, messageId);

  const currentVips = new Set(data.vipList || []);
  const newVips = new Set(top5.map(v => v.username));

  const toGiveVip = top5.filter(v => !currentVips.has(v.username));
  const toRemoveVip = [...currentVips]
    .filter(u => !newVips.has(u))
    .map(u => data.viewers[u]?.displayName || u);

  const logTag = isBroadcasterCaller ? '[TOP DEBUG]' : '[TOP]';
  console.log(`\n${logTag} ╔══════════ Analyse VIP & Classement (TOP ${Math.min(consoleLimit, consoleList.length)}) — ${data.month} ══════════╗`);
  if (isBroadcasterCaller) {
    console.log(`${logTag} ║ 🔧 Mode DEBUG diffuseur actif (@${callerDisplayName || callerUsername}) : Affichage TOP 75`);
  }
  console.log(`${logTag} ║ Total followers de la chaîne : ${totalFollowers}`);
  console.log(`${logTag} ║ Top ${Math.min(consoleLimit, consoleList.length)} viewers ce mois :`);

  consoleList.forEach((v, i) => {
    const rankNum = Math.min(i + 1, totalFollowers);
    const rankLabel = `Rang ${rankNum}/${totalFollowers}`.padStart(16, ' ');
    const vipMark = currentVips.has(v.username) ? ' ★VIP' : '';
    console.log(
      `${logTag} ║ ${rankLabel} : @${v.displayName}${vipMark} — ${v.score} pts` +
      ` | msgs: ${v.messages}, watch: ${v.watchMinutes}min, lurk: ${Math.round(v.lurkMinutes)}min` +
      `, sub: ${v.subs}, giftsub: ${v.giftSubs}, bits: ${v.bits}, raids: ${v.raids}`
    );
  });

  console.log(`${logTag} ╠════════════════════════════════════════════════════════════╣`);

  if (toGiveVip.length > 0) {
    console.log(`${logTag} ║ ✅ À DONNER VIP : ${toGiveVip.map(v => `@${v.displayName}`).join(', ')}`);
  } else {
    console.log(`${logTag} ║ ✅ Tous les top ${VIP_THRESHOLD} ont déjà le VIP.`);
  }

  if (toRemoveVip.length > 0) {
    console.log(`${logTag} ║ ❌ À RETIRER VIP  : ${toRemoveVip.map(n => `@${n}`).join(', ')}`);
  } else {
    console.log(`${logTag} ║ ✅ Aucun VIP à retirer.`);
  }

  console.log(`${logTag} ╚════════════════════════════════════════════════════════════╝\n`);
}

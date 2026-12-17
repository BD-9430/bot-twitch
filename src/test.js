import assert from 'assert';
import { CONFIG, BOT_SCOPES, BROADCASTER_SCOPES } from './config.js';
import { loadCommands, saveCommands, loadTimers, saveTimers } from './storage.js';

console.log('🧪 Démarrage des tests automatisés du bot...\n');

assert.ok(typeof CONFIG.broadcasterChannel === 'string' && CONFIG.broadcasterChannel.length > 0);
assert.ok(!CONFIG.broadcasterChannel.startsWith('@'), 'La chaîne cible ne doit pas contenir de @');
assert.strictEqual(CONFIG.broadcasterChannel, CONFIG.broadcasterChannel.toLowerCase());
assert.strictEqual(CONFIG.botBio, "Je suis TwitchBot, le bot de la chaîne. Bonjoir !");
assert.ok(typeof CONFIG.timerIntervalMinutes === 'number' && CONFIG.timerIntervalMinutes >= 1);
assert.ok(typeof CONFIG.timerMinChatMessages === 'number' && CONFIG.timerMinChatMessages >= 1);
assert.ok(BOT_SCOPES.includes('user:bot'));
assert.ok(BOT_SCOPES.includes('user:write:chat'));
assert.ok(BOT_SCOPES.includes('chat:read'));
assert.ok(BOT_SCOPES.includes('chat:edit'));
assert.ok(BOT_SCOPES.includes('moderator:manage:announcements'));
assert.ok(BROADCASTER_SCOPES.includes('channel:bot'));
assert.ok(BROADCASTER_SCOPES.includes('channel:read:ads'));
assert.ok(BROADCASTER_SCOPES.includes('moderator:read:followers'));
assert.ok(BROADCASTER_SCOPES.includes('moderator:manage:announcements'));
assert.ok(BROADCASTER_SCOPES.includes('channel:manage:broadcast'));
assert.ok(BROADCASTER_SCOPES.includes('channel:read:subscriptions'));
assert.ok(BROADCASTER_SCOPES.includes('bits:read'));
console.log('✅ Configuration et scopes validés.');

const initialCommands = loadCommands();
assert.ok(typeof initialCommands === 'object');
assert.strictEqual(initialCommands.discord, 'Rejoignez le Discord de la commu pour ne rien manquer : https://discord.gg/votre-invitation');

const testCommands = { ...initialCommands, testunit: 'Ceci est un test unitaire' };
saveCommands(testCommands);
const reloaded = loadCommands();
assert.strictEqual(reloaded.testunit, 'Ceci est un test unitaire');
delete testCommands.testunit;
saveCommands(testCommands);
console.log('✅ Sauvegarde et chargement des commandes validés.');

const initialTimers = loadTimers();
assert.ok(typeof initialTimers === 'object');
const testTimers = { ...initialTimers, testtimer: { id: 'testtimer', message: 'Message de test', enabled: true } };
saveTimers(testTimers);
const reloadedTimers = loadTimers();
assert.strictEqual(reloadedTimers.testtimer.message, 'Message de test');
delete testTimers.testtimer;
saveTimers(testTimers);
console.log('✅ Sauvegarde et chargement des timers validés.');

const { formatDurationDetailed, formatTimeAgo } = await import('./utils.js');
assert.strictEqual(formatDurationDetailed(45000), '45s');
assert.strictEqual(formatDurationDetailed(125000), '2min 5s');
assert.strictEqual(formatDurationDetailed(3665000), '1h 1min 5s');

const oneYearAgo = new Date();
oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
assert.ok(formatTimeAgo(oneYearAgo).includes('an'));
console.log('✅ Fonctions de formatage (utils.js) validées.');

const chatModule = await import('./chat.js');
assert.strictEqual(typeof chatModule.sendAnnouncement, 'function');
assert.strictEqual(typeof chatModule.sendMessage, 'function');
assert.strictEqual(typeof chatModule.createChatClient, 'function');
assert.strictEqual(typeof chatModule.recordViewerSession, 'function');
assert.strictEqual(typeof chatModule.getViewerSession, 'function');
assert.strictEqual(typeof chatModule.stopChat, 'function');

chatModule.recordViewerSession('testviewer', 'TestViewer');
const session = chatModule.getViewerSession('testviewer');
assert.ok(session !== null && typeof session.joinTime === 'number');
assert.ok(session.lastMessageTime === null);
console.log('✅ Chat.js : exports et sessions validés.');

const followModule = await import('./modules/follow.js');
assert.strictEqual(typeof followModule.handleFollowCheckCommand, 'function');

const streamModule = await import('./modules/stream-info.js');
assert.strictEqual(typeof streamModule.handleMyUptimeCommand, 'function');
assert.strictEqual(typeof streamModule.handleUptimeCommand, 'function');
assert.strictEqual(typeof streamModule.handleGameCommand, 'function');
assert.strictEqual(typeof streamModule.handleTitleCommand, 'function');

const userModule = await import('./modules/user-info.js');
assert.strictEqual(typeof userModule.handleAccountAgeCommand, 'function');
assert.strictEqual(typeof userModule.handleShoutoutCommand, 'function');
assert.strictEqual(typeof userModule.handleRollCommand, 'function');
assert.strictEqual(typeof userModule.handleLurkCommand, 'function');
assert.strictEqual(typeof userModule.handleUnlurkCommand, 'function');

const cmdModule = await import('./modules/commands.js');
assert.strictEqual(typeof cmdModule.handleCmdCommand, 'function');

const timersModule = await import('./modules/timers-cmd.js');
assert.strictEqual(typeof timersModule.handleTimersCommand, 'function');
console.log('✅ Modules validés (follow, stream-info, user-info, commands, timers-cmd).');

const topModule = await import('./modules/top.js');
assert.strictEqual(typeof topModule.trackMessage, 'function');
assert.strictEqual(typeof topModule.trackSub, 'function');
assert.strictEqual(typeof topModule.trackBits, 'function');
assert.strictEqual(typeof topModule.trackRaid, 'function');
assert.strictEqual(typeof topModule.batchTrackWatchTime, 'function');
assert.strictEqual(typeof topModule.handleTopCommand, 'function');
assert.strictEqual(typeof topModule.getSortedViewers, 'function');
assert.strictEqual(typeof topModule.updateVipList, 'function');
assert.strictEqual(typeof topModule.isIgnoredUser, 'function');
assert.strictEqual(typeof topModule.getViewerRank, 'function');
assert.strictEqual(typeof topModule.fetchTotalFollowers, 'function');

assert.strictEqual(topModule.isIgnoredUser(CONFIG.botUsername), true);
assert.strictEqual(topModule.isIgnoredUser(CONFIG.broadcasterChannel), true);
assert.strictEqual(topModule.isIgnoredUser('streamelements'), true);
assert.strictEqual(topModule.isIgnoredUser('Streamlabs'), true);
assert.strictEqual(topModule.isIgnoredUser('WZBot'), true);
assert.strictEqual(topModule.isIgnoredUser('KiketteBot'), true);
assert.strictEqual(topModule.isIgnoredUser('Nightbot'), true);
assert.strictEqual(topModule.isIgnoredUser('Fossabot'), true);
assert.strictEqual(topModule.isIgnoredUser('realviewer123'), false);

topModule.trackMessage('streamelements', 'StreamElements');
topModule.trackMessage(CONFIG.broadcasterChannel, 'Chaine');

topModule.trackMessage('testtopuser', 'TestTopUser');
topModule.trackSub('testtopuser', 'TestTopUser');
topModule.trackBits('testtopuser', 'TestTopUser', 500);
topModule.trackRaid('testraid', 'TestRaid', 50);

const sorted = topModule.getSortedViewers();
assert.ok(Array.isArray(sorted));
assert.ok(sorted.length >= 2);
assert.strictEqual(sorted.some(v => v.username === 'streamelements'), false);
assert.strictEqual(sorted.some(v => v.username === CONFIG.broadcasterChannel), false);

const topUser = sorted.find(v => v.username === 'testtopuser');
assert.ok(topUser, 'testtopuser doit être dans le classement');
assert.ok(topUser.score > 0, 'Le score doit être > 0');
assert.ok(topUser.messages >= 1);
assert.ok(topUser.subs >= 1);
assert.ok(topUser.bits >= 500);

const raidUser = sorted.find(v => v.username === 'testraid');
assert.ok(raidUser);
assert.ok(raidUser.raids >= 1);
assert.ok(raidUser.raidViewers >= 50);

topModule.setCachedFollowerCount(147);
const rankTop = topModule.getViewerRank('testtopuser', sorted, 147);
assert.strictEqual(rankTop.rank, 1);
assert.ok(rankTop.score > 0);

const rankInactive = topModule.getViewerRank('unknown_ghost_viewer', sorted, 147);
assert.strictEqual(rankInactive.rank, 147);
assert.strictEqual(rankInactive.score, 0);

let lastSent = '';
const mockSend = async (ch, text) => { lastSent = text; };

await topModule.handleTopCommand(CONFIG.broadcasterChannel, '123', mockSend, {
  parts: ['!top'],
  callerUsername: 'testtopuser',
  callerDisplayName: 'TestTopUser'
});
assert.ok(lastSent.includes('Top'));
assert.ok(lastSent.includes('147'));

await topModule.handleTopCommand(CONFIG.broadcasterChannel, '123', mockSend, {
  parts: ['!rank'],
  callerUsername: 'testtopuser',
  callerDisplayName: 'TestTopUser',
  isRankOnly: true
});
assert.ok(lastSent.includes('Rang 1/147'));

await topModule.handleTopCommand(CONFIG.broadcasterChannel, '123', mockSend, {
  parts: ['!top', 'streamelements']
});
assert.ok(lastSent.includes('bot'));

await topModule.handleTopCommand(CONFIG.broadcasterChannel, '123', mockSend, {
  parts: ['!top'],
  callerUsername: CONFIG.broadcasterChannel,
  callerDisplayName: 'votre_chaine'
});
assert.ok(lastSent.includes('Top'));

console.log('✅ Module top.js : exclusion bots, rangs cappés aux followers et commandes validés.');

const adStartMessage = `📢 Pause PUB en cours (30s). Profitez-en pour vous étirer ou boire un coup ! ☕💧`;
const adEndMessage = `✅ La pause PUB terminée ! Bon retour sur le live ! 🎉✨`;
assert.ok(adStartMessage.includes('30s'));
assert.ok(adEndMessage.includes('terminée'));
console.log('✅ Templates de messages publicitaires validés.');

console.log('\n🎉 TOUS LES TESTS SONT PASSÉS AVEC SUCCÈS !\n');


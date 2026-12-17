import { CONFIG } from '../config.js';
import { loadTimers, saveTimers } from '../storage.js';
import { sendMessage } from '../messenger.js';

export async function handleTimersCommand(channel, text, isModOrBroadcaster, messageId) {
  const parts = text.split(' ');
  const action = parts[1]?.toLowerCase();

  if (!isModOrBroadcaster) {
    await sendMessage(channel, `⛔ Seuls les modérateurs et le streamer peuvent gérer les messages automatisés (!timers).`, messageId);
    return;
  }

  if (!action || !['add', 'remove', 'edit', 'delete', 'list'].includes(action)) {
    await sendMessage(channel, `💡 Utilisation : !timers add <id> <réponse> | !timers remove <id> | !timers edit <id> <réponse> | !timers list`, messageId);
    return;
  }

  const timers = loadTimers();

  if (action === 'list') {
    const keys = Object.keys(timers);
    if (keys.length === 0) {
      await sendMessage(channel, `⏱️ Aucun timer automatisé pour le moment. Ajoutez-en avec !timers add <id> <message>`, messageId);
    } else {
      await sendMessage(channel, `⏱️ Timers actifs (${keys.length}) : [${keys.join('], [')}] (intervalle : ${CONFIG.timerIntervalMinutes} min)`, messageId);
    }
    return;
  }

  const rawTimerId = parts[2];
  if (!rawTimerId) {
    await sendMessage(channel, `⚠️ Veuillez spécifier l'identifiant du timer. Ex: !timers add reseaux N'oubliez pas de follow...`, messageId);
    return;
  }

  const timerId = rawTimerId.toLowerCase();
  const responseText = parts.slice(3).join(' ').trim();

  if (action === 'add') {
    if (!responseText) {
      await sendMessage(channel, `⚠️ Veuillez renseigner le message du timer. Ex: !timers add ${timerId} <message>`, messageId);
      return;
    }
    if (timers[timerId]) {
      await sendMessage(channel, `⚠️ Le timer [${timerId}] existe déjà. Utilisez !timers edit ${timerId} <message> pour le changer.`, messageId);
      return;
    }
    timers[timerId] = { id: timerId, message: responseText, enabled: true };
    saveTimers(timers);
    await sendMessage(channel, `✅ Timer [${timerId}] ajouté ! (Il sera diffusé toutes les ${CONFIG.timerIntervalMinutes} minutes si le chat est actif)`, messageId);
    return;
  }

  if (action === 'remove' || action === 'delete') {
    if (!timers[timerId]) {
      await sendMessage(channel, `⚠️ Le timer [${timerId}] n'existe pas.`, messageId);
      return;
    }
    delete timers[timerId];
    saveTimers(timers);
    await sendMessage(channel, `✅ Timer [${timerId}] supprimé avec succès !`, messageId);
    return;
  }

  if (action === 'edit') {
    if (!timers[timerId]) {
      await sendMessage(channel, `⚠️ Le timer [${timerId}] n'existe pas. Utilisez !timers add ${timerId} <message> pour le créer.`, messageId);
      return;
    }
    if (!responseText) {
      await sendMessage(channel, `⚠️ Veuillez renseigner le nouveau message pour le timer [${timerId}].`, messageId);
      return;
    }
    timers[timerId].message = responseText;
    saveTimers(timers);
    await sendMessage(channel, `✅ Message du timer [${timerId}] modifié avec succès !`, messageId);
  }
}

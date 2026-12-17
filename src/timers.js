import { CONFIG } from './config.js';
import { loadTimers } from './storage.js';
import { sendMessage } from './messenger.js';

let messageCounter = 0;
let timerIntervalHandle = null;
let currentTimerIndex = 0;

export function incrementMessageCounter() {
  messageCounter++;
}

export function getMessageCounter() {
  return messageCounter;
}

export function resetMessageCounter() {
  messageCounter = 0;
}

export function startTimers(channelName) {
  if (timerIntervalHandle) {
    clearInterval(timerIntervalHandle);
  }

  const intervalMs = CONFIG.timerIntervalMinutes * 60 * 1000;
  console.log(`[TIMERS] ⏱️ Système de timers démarré (Intervalle : ${CONFIG.timerIntervalMinutes} min, Seuil anti-spam : ${CONFIG.timerMinChatMessages} messages)`);

  timerIntervalHandle = setInterval(async () => {
    try {
      const timersDict = loadTimers();
      const timerKeys = Object.keys(timersDict);

      if (timerKeys.length === 0) {
        return;
      }

      if (messageCounter < CONFIG.timerMinChatMessages) {
        console.log(`[TIMERS] 💤 Chat calme (${messageCounter}/${CONFIG.timerMinChatMessages} messages). Envoi du timer différé.`);
        return;
      }

      const currentKey = timerKeys[currentTimerIndex % timerKeys.length];
      const timer = timersDict[currentKey];
      currentTimerIndex++;

      if (timer && timer.message) {
        console.log(`[TIMERS] 📢 Diffusion du timer [${currentKey}]`);
        await sendMessage(channelName, timer.message);
        resetMessageCounter();
      }
    } catch (error) {
      console.error('[TIMERS] Erreur lors de la diffusion d\'un timer :', error.message);
    }
  }, intervalMs);
}

export function stopTimers() {
  if (timerIntervalHandle) {
    clearInterval(timerIntervalHandle);
    timerIntervalHandle = null;
    console.log('[TIMERS] Système de timers arrêté.');
  }
}

import fs from 'fs';
import { DATA_DIR, COMMANDS_FILE, TIMERS_FILE, TOKENS_FILE } from './config.js';

export function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadCommands() {
  ensureDataDir();
  try {
    if (fs.existsSync(COMMANDS_FILE)) {
      const data = fs.readFileSync(COMMANDS_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Erreur lors de la lecture de commands.json:', error.message);
  }
  return {};
}

export function saveCommands(commands) {
  ensureDataDir();
  try {
    fs.writeFileSync(COMMANDS_FILE, JSON.stringify(commands, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de commands.json:', error.message);
    return false;
  }
}

export function loadTimers() {
  ensureDataDir();
  try {
    if (fs.existsSync(TIMERS_FILE)) {
      const data = fs.readFileSync(TIMERS_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Erreur lors de la lecture de timers.json:', error.message);
  }
  return {};
}

export function saveTimers(timers) {
  ensureDataDir();
  try {
    fs.writeFileSync(TIMERS_FILE, JSON.stringify(timers, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de timers.json:', error.message);
    return false;
  }
}

export function loadTokens() {
  ensureDataDir();
  try {
    if (fs.existsSync(TOKENS_FILE)) {
      const data = fs.readFileSync(TOKENS_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Erreur lors de la lecture de tokens.json:', error.message);
  }
  return null;
}

export function saveTokens(tokens) {
  ensureDataDir();
  try {
    fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de tokens.json:', error.message);
    return false;
  }
}

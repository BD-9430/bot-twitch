import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const COMMANDS_FILE = path.resolve(DATA_DIR, 'commands.json');
export const TIMERS_FILE = path.resolve(DATA_DIR, 'timers.json');
export const TOKENS_FILE = path.resolve(DATA_DIR, 'tokens.json');

export const CONFIG = {
  clientId: process.env.TWITCH_CLIENT_ID || '',
  clientSecret: process.env.TWITCH_CLIENT_SECRET || '',
  broadcasterChannel: (process.env.BROADCASTER_CHANNEL || 'obbywantv').trim().toLowerCase().replace(/^@/, ''),
  botUsername: (process.env.BOT_USERNAME || 'ObbyBot').trim(),
  botBio: "Je suis ObbyBot, le bot d'Obby pour son stream et sa communauté. Bonjoir !",
  port: parseInt(process.env.PORT || '3000', 10),
  redirectUri: process.env.REDIRECT_URI || `http://localhost:${process.env.PORT || '3000'}/auth/callback`,
  timerIntervalMinutes: Math.max(1, parseInt(process.env.TIMER_INTERVAL_MINUTES || '15', 10)),
  timerMinChatMessages: Math.max(1, parseInt(process.env.TIMER_MIN_CHAT_MESSAGES || '5', 10)),
};

export const BOT_SCOPES = [
  'user:bot',
  'user:write:chat',
  'user:read:chat',
  'chat:read',
  'chat:edit',
  'user:edit',
  'moderator:manage:announcements'
];

export const BROADCASTER_SCOPES = [
  'channel:bot',
  'channel:read:ads',
  'moderator:read:followers',
  'moderator:manage:announcements',
  'channel:manage:broadcast',
  'channel:read:subscriptions',
  'bits:read',
];

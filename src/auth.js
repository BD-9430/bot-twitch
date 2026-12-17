import { RefreshingAuthProvider } from '@twurple/auth';
import { CONFIG } from './config.js';
import { loadTokens, saveTokens } from './storage.js';

let authProviderInstance = null;

export async function createAuthProvider() {
  const tokens = loadTokens();

  if (!tokens || !tokens.bot) {
    throw new Error(
      "Tokens d'authentification manquants ! Veuillez d'abord exécuter 'npm run auth'."
    );
  }

  const authProvider = new RefreshingAuthProvider({
    clientId: CONFIG.clientId,
    clientSecret: CONFIG.clientSecret,
    onRefresh: async (userId, newTokenData) => {
      const currentTokens = loadTokens() || {};
      if (currentTokens.bot && currentTokens.bot.userId === userId) {
        currentTokens.bot = { ...currentTokens.bot, ...newTokenData };
        console.log(`[AUTH] Token rafraîchi pour le Bot (@${currentTokens.bot.userName})`);
      } else if (currentTokens.broadcaster && currentTokens.broadcaster.userId === userId) {
        currentTokens.broadcaster = { ...currentTokens.broadcaster, ...newTokenData };
        console.log(`[AUTH] Token rafraîchi pour le Streamer (@${currentTokens.broadcaster.userName})`);
      }
      saveTokens(currentTokens);
    }
  });

  if (tokens.bot) {
    await authProvider.addUserForToken(tokens.bot, ['chat']);
    console.log(`[AUTH] Compte Bot chargé : @${tokens.bot.userName} (${tokens.bot.userId})`);
  }

  if (tokens.broadcaster) {
    await authProvider.addUserForToken(tokens.broadcaster);
    console.log(`[AUTH] Compte Streamer chargé : @${tokens.broadcaster.userName} (${tokens.broadcaster.userId})`);
  }

  authProviderInstance = authProvider;
  return authProvider;
}

export function getAuthProvider() {
  return authProviderInstance;
}

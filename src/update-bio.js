import { ApiClient } from '@twurple/api';
import { RefreshingAuthProvider } from '@twurple/auth';
import { CONFIG } from './config.js';
import { loadTokens, saveTokens } from './storage.js';

async function updateBio() {
  const tokens = loadTokens();

  if (!tokens?.bot?.accessToken) {
    console.error('❌ Le compte bot n\'est pas encore authentifié.');
    console.error('Veuillez d\'abord exécuter "npm run auth" pour associer le bot.');
    process.exit(1);
  }

  const authProvider = new RefreshingAuthProvider({
    clientId: CONFIG.clientId,
    clientSecret: CONFIG.clientSecret,
    onRefresh: async (userId, newTokenData) => {
      const currentTokens = loadTokens() || {};
      if (currentTokens.bot && currentTokens.bot.userId === userId) {
        currentTokens.bot = { ...currentTokens.bot, ...newTokenData };
        saveTokens(currentTokens);
      }
    }
  });

  await authProvider.addUserForToken(tokens.bot, ['chat']);
  const apiClient = new ApiClient({ authProvider });

  try {
    console.log(`⏳ Mise à jour de la biographie Twitch pour @${tokens.bot.userName}...`);
    const updatedUser = await apiClient.users.updateAuthenticatedUser(tokens.bot.userId, {
      description: CONFIG.botBio
    });

    console.log('✅ Biographie Twitch mise à jour avec succès !');
    console.log(`Description actuelle : "${updatedUser.description}"`);
  } catch (error) {
    console.error('❌ Échec de la mise à jour de la biographie Twitch :', error.message);
    console.log('Note : Vous pouvez aussi définir manuellement cette description dans les paramètres de la chaîne Twitch.');
  }
}

updateBio();

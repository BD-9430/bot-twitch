import { loadCommands, saveCommands } from '../storage.js';
import { sendMessage } from '../messenger.js';

export async function handleCmdCommand(channel, text, isModOrBroadcaster, messageId) {
  const parts = text.split(' ');
  const action = parts[1]?.toLowerCase();

  if (action === 'list') {
    const commands = loadCommands();
    const keys = Object.keys(commands);
    if (keys.length === 0) {
      await sendMessage(channel, `📜 Aucune commande personnalisée pour le moment. Créez-en avec !cmd add <nom> <texte>`, messageId);
    } else {
      await sendMessage(channel, `📜 Commandes personnalisées : !${keys.join(', !')}`, messageId);
    }
    return;
  }

  if (!isModOrBroadcaster) {
    await sendMessage(channel, `⛔ Seuls les modérateurs et le streamer peuvent gérer les commandes !cmd.`, messageId);
    return;
  }

  if (!action || !['add', 'remove', 'edit', 'delete'].includes(action)) {
    await sendMessage(channel, `💡 Utilisation : !cmd add <nom> <réponse> | !cmd remove <nom> | !cmd edit <nom> <réponse> | !cmd list`, messageId);
    return;
  }

  const rawCmdName = parts[2];
  if (!rawCmdName) {
    await sendMessage(channel, `⚠️ Veuillez spécifier le nom de la commande. Ex: !cmd add discord Rejoins notre serveur...`, messageId);
    return;
  }

  const cmdId = rawCmdName.replace(/^!/, '').toLowerCase();
  const responseText = parts.slice(3).join(' ').trim();
  const commands = loadCommands();

  if (action === 'add') {
    if (!responseText) {
      await sendMessage(channel, `⚠️ Veuillez fournir le texte de la réponse. Ex: !cmd add ${cmdId} <message>`, messageId);
      return;
    }
    if (commands[cmdId]) {
      await sendMessage(channel, `⚠️ La commande !${cmdId} existe déjà ! Utilisez !cmd edit ${cmdId} <réponse> pour la modifier.`, messageId);
      return;
    }
    commands[cmdId] = responseText;
    saveCommands(commands);
    await sendMessage(channel, `✅ Commande !${cmdId} ajoutée avec succès !`, messageId);
    return;
  }

  if (action === 'remove' || action === 'delete') {
    if (!commands[cmdId]) {
      await sendMessage(channel, `⚠️ La commande !${cmdId} n'existe pas.`, messageId);
      return;
    }
    delete commands[cmdId];
    saveCommands(commands);
    await sendMessage(channel, `✅ Commande !${cmdId} supprimée avec succès !`, messageId);
    return;
  }

  if (action === 'edit') {
    if (!commands[cmdId]) {
      await sendMessage(channel, `⚠️ La commande !${cmdId} n'existe pas. Utilisez !cmd add ${cmdId} <réponse> pour la créer.`, messageId);
      return;
    }
    if (!responseText) {
      await sendMessage(channel, `⚠️ Veuillez spécifier le nouveau message pour !${cmdId}.`, messageId);
      return;
    }
    commands[cmdId] = responseText;
    saveCommands(commands);
    await sendMessage(channel, `✅ Commande !${cmdId} mise à jour avec succès !`, messageId);
  }
}

# 🤖 TwitchBot - Bot Twitch pour @votre_chaine

Bot Twitch officiel conçu pour la chaîne **[@votre_chaine](https://twitch.tv/votre_chaine)**, développé en **Node.js** avec l'écosystème officiel **Twurple** (API Helix et EventSub WebSocket).

---

## ✨ Fonctionnalités

1. **Déclaration officielle auprès de l'API Twitch (Badge Chat Bot) :**
   - Utilise les scopes officiels `user:bot` et `channel:bot`.
   - Envoie les messages via l'endpoint Helix `POST /helix/chat/messages` qui confère le badge officiel **Chat Bot** dans le chat et dans la liste des spectateurs.

2. **Alertes en direct (EventSub WebSocket en temps réel) :**
   - 🔴 **Début de live** (`stream.online`) : annonce automatique dans le chat.
   - 📢 **Coupures publicitaires** (`channel.ad_break.begin`) : annonce via `/announce` avec durée exacte, puis annonce de fin automatique.
   - 💜 **Nouveaux follows** (`channel.follow`) : souhaite la bienvenue au nouveau follower.
   - ⭐ **Subs & Gift subs** (`channel.subscribe`, `channel.subscription.gift`) : annonce dans le chat + comptabilisation dans le classement.
   - 💎 **Bits** (`channel.cheer`) : annonce dans le chat + comptabilisation dans le classement.
   - 🚀 **Raids entrants** (`channel.raid`) : annonce dans le chat + comptabilisation dans le classement.

3. **Classement mensuel des viewers (`!top`) :**
   - Comptabilise automatiquement la contribution de chaque viewer chaque mois : messages envoyés, temps de visionnage actif, lurk, subs, bits, raids.
   - Remise à zéro automatique au 1er de chaque mois.
   - Affiche le **top 5** dans le chat à chaque `!top`.
   - Génère dans les **logs serveur** le top 25 complet avec détails et une analyse VIP (qui mérite d'obtenir/perdre le rôle VIP).
   - Stockage persistant dans `data/scores.json`.

4. **Commandes personnalisées (`!cmd`) :**
   - Création, modification et suppression de commandes chat dynamiques.
   - Stockage persistant dans `data/commands.json`.

5. **Messages automatisés programmés (`!timers`) :**
   - Messages périodiques envoyés selon un intervalle configurable.
   - Anti-spam intégré : ne s'envoie que si le chat est actif (seuil de messages configurable).
   - Stockage persistant dans `data/timers.json`.

---

## 📁 Structure du Projet

```text
├── data/
│   ├── commands.json      # Commandes personnalisées persistantes
│   ├── timers.json        # Timers automatiques persistants
│   ├── tokens.json        # Tokens OAuth Twitch (bot et streamer)
│   └── scores.json        # Classement mensuel des viewers (auto-généré)
├── src/
│   ├── bot.js             # Point d'entrée principal
│   ├── auth.js            # Authentification avec auto-refresh des tokens
│   ├── chat.js            # Client chat (Helix + IRC), routing des commandes
│   ├── eventsub.js        # Alertes EventSub WebSocket (live, pubs, follows, subs, bits, raids)
│   ├── timers.js          # Boucle périodique des messages automatiques
│   ├── messenger.js       # Couche d'indirection sendMessage/sendAnnouncement
│   ├── storage.js         # Lecture/écriture des fichiers JSON
│   ├── utils.js           # Fonctions utilitaires (formatage durée, date)
│   ├── config.js          # Configuration globale et chargement de .env
│   ├── setup-auth.js      # Serveur OAuth local pour l'authentification
│   ├── update-bio.js      # Script de mise à jour de la bio Twitch du bot
│   └── test.js            # Tests unitaires
├── src/modules/
│   ├── top.js             # Classement mensuel, scoring, analyse VIP
│   ├── follow.js          # Commande !fc / !followage
│   ├── stream-info.js     # Commandes !myuptime, !uptime, !game, !title
│   ├── user-info.js       # Commandes !accountage, !so, !roll, !lurk, !unlurk
│   ├── commands.js        # Gestion !cmd (add/remove/edit/list)
│   └── timers-cmd.js      # Gestion !timers (add/remove/edit/list)
├── .env.example           # Modèle de variables d'environnement
├── package.json           # Dépendances et scripts npm
└── README.md              # Documentation
```

---

## 🚀 Guide d'installation et de démarrage

### 1. Prérequis
- [Node.js](https://nodejs.org/) (version 18 ou supérieure, testé avec Node 24).
- Un compte Twitch pour le bot (`TwitchBot`).
- Le compte Twitch du streamer (`votre_chaine`).

---

### 2. Créer l'application sur la console Twitch Développeur

1. Rendez-vous sur [https://dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps).
2. Cliquez sur **« Enregistrer votre application »** et remplissez :
   - **Nom** : `TwitchBot`
   - **URL de redirection OAuth** : `http://localhost:3000/auth/callback`
   - **Catégorie** : *Chat Bot* — **Type de client** : *Confidentiel*
3. Copiez votre **Client ID** et générez un **Client Secret**.

---

### 3. Configurer le fichier `.env`

```bash
cp .env.example .env
```

```env
TWITCH_CLIENT_ID=votre_client_id_ici
TWITCH_CLIENT_SECRET=votre_client_secret_ici
BROADCASTER_CHANNEL=votre_chaine
BOT_USERNAME=TwitchBot
PORT=3000
TIMER_INTERVAL_MINUTES=15
TIMER_MIN_CHAT_MESSAGES=5
```

---

### 4. Authentification (`npm run auth`)

```bash
npm run auth
```

1. Ouvrez **`http://localhost:3000`** dans votre navigateur.
2. **Étape 1 :** Connectez le Bot (compte `TwitchBot`).
3. **Étape 2 :** Connectez le Streamer (compte `@votre_chaine`).
4. Les tokens sont sauvegardés dans `data/tokens.json` et se rafraîchissent automatiquement.

> 💡 Les scopes `channel:read:subscriptions` et `bits:read` sont requis pour tracker les subs et bits dans le classement. Si ces fonctionnalités n'étaient pas présentes lors de votre première auth, relancez `npm run auth`.

---

### 5. Lancer le Bot

```bash
npm start
```

---

## 🎮 Commandes du Chat

### 💬 Commandes Spectateurs
| Commande | Qui peut l'utiliser | Action |
| :--- | :--- | :--- |
| `!top` | Tout le monde | Affiche le top 5 viewers du mois avec rangs et son propre rang |
| `!top <pseudo>` ou `!rank [pseudo]` | Tout le monde | Affiche son rang ou celui du viewer spécifié (ex: Rang 1/147) |
| `!fc` ou `!fc <pseudo>` | Tout le monde | Vérifie depuis quand un spectateur suit la chaîne |
| `!myuptime` ou `!watchtime` | Tout le monde | Affiche son temps de présence sur le live en cours |
| `!uptime` | Tout le monde | Affiche depuis combien de temps le stream est en ligne |
| `!game` ou `!jeu` | Tout le monde | Affiche la catégorie / jeu actuel |
| `!title` ou `!titre` | Tout le monde | Affiche le titre du live |
| `!accountage` ou `!age` | Tout le monde | Affiche la date de création du compte Twitch |
| `!roll [max]` ou `!de [max]` | Tout le monde | Tire un nombre aléatoire (défaut 1-100) |
| `!lurk` / `!unlurk` | Tout le monde | Signale son mode lurk / retour actif |

### 🛡️ Commandes Modération
| Commande | Qui peut l'utiliser | Action |
| :--- | :--- | :--- |
| `!so <pseudo>` | Modos & Streamer | Envoie un shoutout avec le lien officiel Twitch |
| `!testad [durée]` | Modos & Streamer | Simule une coupure publicitaire et son annonce de fin |
| `!game <jeu>` | Modos & Streamer | Modifie la catégorie du stream |
| `!title <titre>` | Modos & Streamer | Modifie le titre du stream |

### 🛠️ Commandes Personnalisées (`!cmd`)
| Commande | Qui peut l'utiliser | Action |
| :--- | :--- | :--- |
| `!cmd add <id> <texte>` | Modos & Streamer | Crée la commande `!<id>` |
| `!cmd remove <id>` | Modos & Streamer | Supprime la commande `!<id>` |
| `!cmd edit <id> <texte>` | Modos & Streamer | Modifie la commande `!<id>` |
| `!cmd list` ou `!commands` | Tout le monde | Liste toutes les commandes disponibles |

### ⏱️ Messages Automatiques (`!timers`)
| Commande | Qui peut l'utiliser | Action |
| :--- | :--- | :--- |
| `!timers add <id> <texte>` | Modos & Streamer | Crée un timer automatique |
| `!timers remove <id>` | Modos & Streamer | Supprime un timer |
| `!timers edit <id> <texte>` | Modos & Streamer | Modifie le texte du timer |
| `!timers list` | Modos & Streamer | Liste les timers configurés |

---

## 📊 Système de Classement & Rangs (`!top`, `!rank`)

Le bot comptabilise automatiquement la contribution de chaque viewer au fil du mois :

| Contribution | Points |
| :--- | :--- |
| 1 message envoyé | 2 pts |
| 1 min de watch (actif, a chatté) | 1 pt |
| 1 min de lurk (présent mais silencieux) | 0.3 pts |
| 1 sub | 150 pts |
| 1 gift sub offert | 50 pts |
| 100 bits | 10 pts |
| 1 raid | 75 pts |
| 1 viewer amené en raid | 0.5 pts |

### 🎯 Système de Rangs
- **Rangs plafonnés au nombre de followers de la chaîne** (ex : avec 147 followers, le rang de base de tout le monde est **147/147**).
- Plus un spectateur participe, plus il grimpe vers le **Rang 1/147**.
- **`!top`** : Affiche les 5 premiers viewers avec leurs médailles et rangs, ainsi que le rang personnel de celui qui tape la commande.
- **`!rank`** ou **`!top <pseudo>`** : Affiche directement le rang et le score précis d'un utilisateur.

### 🚫 Exclusion des Bots & Streamer
Sont automatiquement exclus de tout le système de points et de classement :
- Le streamer (**@votre_chaine**)
- Le bot (**@TwitchBot**)
- Tous les chatbots connus : **StreamElements**, **Streamlabs**, **Nightbot**, **WZBot**, **KiketteBot**, **FossaBot**, **Moobot**, **Botisimo**, **SoundAlerts**, **CreatisBot**, **CommanderRoot**, etc.

### 👑 Attribution des VIP
À chaque `!top` :
- **Logs console serveur** : Top 25 complet par défaut, et **TOP 75 en mode DEBUG** lorsque c'est le streamer (**@votre_chaine**) qui tape `!top`.
- **Analyse VIP automatique** : Indique clairement les viewers qui méritent d'obtenir ou de perdre le rôle VIP.

Le classement se **remet à zéro automatiquement** au 1er de chaque mois.

---

## 🧪 Tests Unitaires

```bash
node src/test.js
```


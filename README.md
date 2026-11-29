# Cour Royale

Forum immersif à la Bridgerton : proclamations au Grand Hall, faveurs, rangs, succès et Gazette satirique de Lady Vermeil générée par IA.

**Stack** : Nuxt 4 (SPA statique) · Pinia · Tailwind · GSAP · **Supabase** (Auth Google, Postgres + RLS, Realtime, Edge Function) · Gemma via l'API Gemini.

## Architecture

```
Navigateur (Nuxt SPA, hébergement statique)
 ├─ Supabase Auth ........ connexion Google (PKCE)
 ├─ Postgres + RLS ....... nobles, proclamations, likes, articles
 ├─ Realtime ............. flux du Hall, Gazette, fiche du noble, présence
 └─ Edge Function ........ vermeil-gossip → Gemini/Gemma → table articles
```

Règle d'or : **le client n'envoie que des intentions** (un texte, un like, un nouveau nom). Influence, réputation, rangs, compteurs et succès sont calculés par des triggers SQL. Les droits par colonne empêchent un utilisateur de s'attribuer des points depuis la console.

| Fichier | Rôle |
|---|---|
| `supabase/migrations/20261129000000_init.sql` | Tables, RLS, triggers, RPC, seeds (succès + rangs), Realtime |
| `supabase/migrations/20261129120000_social.sql` | Commentaires, Salle de Bal, clubs, Plis Scellés |
| `supabase/functions/vermeil-gossip/index.ts` | Génération de la chronique (auth vérifiée, cooldown en base) |
| `app/stores/user.ts` | Session, fiche noble, présence, profil |
| `app/stores/court.ts` | Proclamations, likes, Gazette |
| `app/pages/confirm.vue` | Retour OAuth Google |

## Mise en place (faisable depuis le navigateur)

### 1. Projet Supabase
1. Crée un projet sur [supabase.com](https://supabase.com) (région `eu-west`, Paris ou Francfort).
2. **SQL Editor → New query** : colle tout `supabase/migrations/20261129000000_init.sql`, puis **Run**.

### 2. Connexion Google
1. [Google Cloud Console](https://console.cloud.google.com) → *APIs & Services* → *Credentials* → *Create credentials* → *OAuth client ID* → type **Web application**.
2. *Authorized redirect URIs* : `https://<ref-du-projet>.supabase.co/auth/v1/callback`.
3. Supabase → **Authentication → Sign In / Providers → Google** : active-le et colle le *Client ID* et le *Client secret*.
4. Supabase → **Authentication → URL Configuration** :
   - *Site URL* : l'URL de prod (ex. `https://cour-royale.netlify.app`)
   - *Redirect URLs* : `http://localhost:3000/**` et `https://<ton-domaine>/**`

### 3. Edge Function Lady Vermeil
1. Supabase → **Edge Functions → Deploy a new function → Via Editor**, nom : `vermeil-gossip`.
2. Colle le contenu de `supabase/functions/vermeil-gossip/index.ts`, puis déploie (laisse *Verify JWT* activé).
3. **Edge Functions → Secrets** : ajoute `GEMINI_API_KEY` (clé de [Google AI Studio](https://aistudio.google.com/apikey)) et, si besoin, `GEMINI_MODEL` (par défaut `gemma-4-26b-a4b-it`).

En CLI, l'équivalent : `supabase link`, `supabase db push`, `supabase functions deploy vermeil-gossip`, `supabase secrets set GEMINI_API_KEY=...`.

### 4. Lancer en local
```bash
cp .env.example .env   # SUPABASE_URL + SUPABASE_KEY (Project Settings → API)
npm install
npm run dev            # http://localhost:3000
```

### 5. Déployer
GitHub Actions publie sur GitHub Pages à chaque push sur `main` (`.github/workflows/deploy.yml`) :
https://nikuspokus.github.io/cour-royale/. Chaque PR est vérifiée par un build (`ci.yml`).

## Règles métier (côté base)

| Action | Effet |
|---|---|
| Inscription | Nom de noble unique généré (jamais le nom Google) + *Brevet de Noblesse* (+10 rép., +100 infl.) |
| Proclamation | +10 influence, compteur Vermeil +1 ; 1 post / 10 s maximum |
| Faveur reçue | +5 influence à l'auteur (retirée si le like est retiré ; rien en se likant soi-même) |
| Connexion | Compteur `logons` +1, au plus une fois par heure |
| Chronique | Cooldown global 10 min ; en automatique, 2 nouvelles proclamations minimum ; le noble visé gagne *Sujet de Scandale* |
| Commentaire reçu | +3 influence à l'auteur du post (pas pour soi-même) ; 1 commentaire / 3 s |
| Salle de Bal / clubs | 1 message / 2 s par salon ; un club n'est lisible qu'à partir de son niveau de rang |
| Pli scellé | Visible uniquement par l'expéditeur et le destinataire ; le 1er envoi donne *Protecteur des Secrets* |

Encore statique : le Forum Royal. L'app est installable (PWA) depuis le navigateur.

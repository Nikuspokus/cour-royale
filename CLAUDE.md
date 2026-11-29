# Cour Royale — contexte pour Claude

Forum à la Bridgerton. Nuxt 4 en **SPA statique** (`ssr: false`), Pinia, Tailwind, GSAP. Backend : **Supabase** (projet `cour-royale`, ref `nhqgxtmxurxhlbtppaeg`, région Paris).

## Règles
- Répondre en français, concis et technique.
- Le client n'envoie que des intentions (texte, like, nom). **Influence, réputation, rangs, compteurs et succès sont calculés en SQL** (triggers). Ne jamais les calculer côté client.
- Toute évolution du schéma = **nouveau fichier** dans `supabase/migrations/` (ne pas modifier `20261129000000_init.sql`), avec RLS et droits par colonne.
- Pas de clé secrète dans le dépôt. `GEMINI_API_KEY` vit dans les secrets de l'Edge Function.
- Travailler sur une branche + PR ; la fusion dans `main` déclenche le déploiement GitHub Pages (`.github/workflows/deploy.yml`), URL : https://nikuspokus.github.io/cour-royale/.
- Vérifier avant de pousser : `npm run generate` doit passer.

## Carte du code
- `app/stores/user.ts` : session (`useSupabaseUser()` renvoie des claims, l'id est `sub`), fiche noble, présence Realtime.
- `app/stores/court.ts` : proclamations, likes, Gazette, clubs, notables/tendances ; mappe les lignes SQL (snake_case) vers les objets des pages.
- `app/stores/letters.ts` : Plis Scellés (table `letters`, RLS expéditeur/destinataire, temps réel, `mark_letters_read`).
- `app/composables/useRoomChat.ts` : chat temps réel d'un salon (`salle-de-bal` ou `club:<id>`, accès via `can_access_room`).
- `app/components/CommentsPanel.vue` : commentaires d'une proclamation (temps réel).
- `app/composables/useToast.ts` + `ToastHost.vue` : notifications ; **ne jamais utiliser `alert()`**. Messages d'erreur via `courtError()`.
- `app/pages/confirm.vue` : retour OAuth Google (PKCE).
- `app/utils/asset.ts` : préfixe les chemins `/assets/...` avec le baseURL (obligatoire pour toute image, site servi sous `/cour-royale/`).
- `supabase/functions/vermeil-gossip/index.ts` : chronique Lady Vermeil (Gemma via API Gemini), cooldown via RPC `claim_dss_slot`.
- `app/data/mock_data.json` : ne sert plus que de repli hors ligne pour les rangs (`noble_ranks` en base).
- PWA : module `@vite-pwa/nuxt` (manifeste dans `nuxt.config.ts`, icônes `public/pwa-*.png`).
- Migrations : `20261129000000_init.sql` (base), `20261129120000_social.sql` (commentaires, salons, clubs, plis).

## Reste à faire
- Forum Royal (`forum/index.vue`) : débats encore statiques.
- Upload d'images (Supabase Storage) : boutons image/pièce jointe du Hall désactivés, avatar personnalisé.
- Tests automatisés (pgTAP pour la RLS/triggers, Vitest pour les stores), types Supabase générés.
- Immersion : sons, animation du sceau, galerie des médailles, illustrations IA de la Gazette.

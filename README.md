# Landing page — Solution Lead (Meta Ads)

Landing page de génération de leads pour **Solution Lead**, conçue pour être utilisée comme destination de publicités Facebook / Instagram.

- Design aligné sur l'identité de solutionlead.ca (noir chaud, or, Space Grotesk / Inter)
- Formulaire de qualification (revenus 250 000 $+, territoire)
- **Pixel Meta** : `PageView` + `Lead` + correspondance avancée (SHA-256) + `eventID` pour déduplication CAPI
- **Webhook CRM** prêt (GoHighLevel, Zapier, Make, n8n…)
- Capture des UTM, `fbclid`, `_fbp` / `_fbc`
- Bandeau de consentement cookies (Loi 25 — Québec)
- **Page de confirmation** (`merci.html`) avec vidéo + calendrier de réservation
- 100 % statique, aucune dépendance, aucun build

## Parcours

1. Le visiteur arrive sur `index.html` (page de pub) et remplit le formulaire de qualification.
2. Le formulaire envoie le lead au webhook, puis redirige vers `merci.html`.
3. Sur `merci.html`, le visiteur regarde la vidéo et réserve son créneau dans le calendrier.
4. L'événement `Lead` part **depuis `merci.html`** (après le chargement du pixel), avec le même `eventID` que celui envoyé au CRM.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La landing page (formulaire) |
| `merci.html` | Page de confirmation : vidéo + calendrier |
| `styles.css` | Styles (couleurs dans `:root`) |
| `script.js` | Formulaire, validation, pixel, webhook, page merci |
| `config.js` | **À remplir** : pixel, webhook, calendrier |
| `legal.html` | Gabarit conditions / confidentialité |
| `assets/solution-lead.mp4` | Vidéo de la page de confirmation |
| `assets/video-poster.jpg` | Image d'aperçu de la vidéo |
| `logo-320.png` | Logo Solution Lead |
| `favicon.svg` | Icône d'onglet |
| `README.md` | Ce guide |

## 1. Tester en local

```bash
cd landing-leads
npx serve .
# ou
python -m http.server 8080
```

Ouvrir `http://localhost:3000` (ou `:8080`). Ne pas ouvrir `index.html` directement en `file://` : le webhook et certaines API navigateur peuvent être bloqués.

## 2. Brancher le Pixel Meta

1. Gestionnaire d'événements Meta → **Sources de données** → votre pixel → **Paramètres** → copier l'ID.
2. Dans `config.js` :

```js
pixelId: "1234567890123456",
```

3. Événements envoyés automatiquement :
   - `PageView` au chargement de chaque page (après acceptation des cookies si `requireConsent: true`)
   - `Lead` au chargement de `merci.html`, avec le `eventID` généré à la soumission (déduplication CAPI)
   - `LeadFormSuccess` sur `merci.html`, juste après `Lead`

> Le lead est enregistré dans `sessionStorage` (`sl_lead`) à la soumission, puis `Lead` part sur la page de confirmation. La clé est effacée après l'envoi pour éviter les doublons si la page est rechargée.
>
> Si le webhook échoue, le visiteur reste sur le formulaire avec un message d'erreur : Meta ne compte pas un faux lead. Corrigez l'endpoint et re-testez.

Le lien « Gérer les cookies » (pied de page) permet de rouvrir le bandeau et de changer le choix.

### Tester le pixel

- Installer l'extension **Meta Pixel Helper**.
- Ou Meta Events Manager → **Tester les événements** → saisir l'URL de la page.
- En local, `requireConsent: false` accélère les tests (remettre `true` en production).

## 3. Recevoir les leads (webhook)

Renseigner l'URL dans `config.js` :

```js
webhookUrl: "https://services.leadconnectorhq.com/hooks/XXXXXXXX",
```

La page envoie un `POST` JSON :

```json
{
  "source": "landing-meta-ads",
  "event_name": "Lead",
  "event_id": "e2f1c0d4-...",
  "event_time": 1765000000,
  "event_source_url": "https://.../publicite-meta-ads?utm_source=facebook",
  "landing_page": "https://...",
  "submitted_at": "2026-12-07T14:32:00.000Z",
  "lead": {
    "firstName": "Jean",
    "lastName": "Tremblay",
    "email": "jean@entreprise.com",
    "company": "Toiture Tremblay",
    "phone": "(514) 555-0123",
    "phoneNormalized": "5145550123",
    "postalCode": "J4T 1A1",
    "qualified": true,
    "language": "fr-CA"
  },
  "tracking": {
    "utm_source": "facebook",
    "utm_medium": "paid",
    "utm_campaign": "meta-leads-qc",
    "fbclid": "...",
    "landing_page": "...",
    "referrer": "...",
    "first_seen": "..."
  },
  "click_ids": { "fbp": "fb.1...", "fbc": "fb.1..." },
  "consent": { "advertising": "granted", "sms": true, "timestamp": "..." },
  "user_agent": "...",
  "page_variant": "meta-ads-fr"
}
```

### Recommandations par outil

- **GoHighLevel** : Automation → Trigger « Inbound Webhook » → mapper les champs `lead.*`.
- **Zapier / Make / n8n** : Webhook → « Catch Hook », puis créer le contact + notification courriel/SMS.
- **CORS** : si votre endpoint refuse les appels navigateur, passez par un petit proxy (Cloudflare Worker) ou un service comme Formspree. Testez toujours depuis le domaine final.

### Conversions API (recommandé)

Le champ `event_id` est généré côté page et envoyé au webhook. Pour une déduplication parfaite :

1. Le webhook transmet le lead à Make/n8n/GoHighLevel.
2. Une étape serveur envoie le même `event_id` à la **Conversions API** Meta avec les données hachées.
3. Meta déduplique automatiquement l'événement navigateur et l'événement serveur.

## 4. Page de confirmation (vidéo + calendrier)

`merci.html` s'affiche automatiquement après l'envoi du formulaire. Elle contient deux blocs :

1. **Vidéo** — `assets/solution-lead.mp4` (lecteur natif, image d'aperçu `assets/video-poster.jpg`). Elle démarre automatiquement, en mode **muet** (règle d'autoplay des navigateurs). Un bouton « Activer le son » s'affiche par-dessus; il disparaît dès que le son est activé. Si le visiteur a demandé moins d'animations (`prefers-reduced-motion`), la vidéo ne démarre pas toute seule.
2. **Calendrier** — un `iframe` alimenté par `calendarUrl`.

### Brancher le calendrier

Dans `config.js` :

```js
calendarUrl: "https://api.leadconnectorhq.com/widget/booking/XXXXXXXX",
```

Tant que `calendarUrl` est vide, un panneau de remplacement s'affiche avec le numéro de téléphone. Dès qu'une URL est fournie, l'iframe la charge et le panneau disparaît.

> Utilisez le lien **embed / iframe** de votre outil (GoHighLevel, Calendly, Cal.com…), pas le lien de partage de la page. Testez toujours depuis le domaine final : certains outils bloquent l'intégration dans une iframe.

Le prénom saisi est repris dans le titre de la page (stocké temporairement dans `sessionStorage`, puis effacé avec le lead).

## 5. Suivre les campagnes

Toutes les URLs de pub peuvent inclure des paramètres, ils sont capturés automatiquement :

```
https://votre-domaine.com/?utm_source=facebook&utm_medium=paid&utm_campaign=toiture-qc&utm_content=video-a
```

Les valeurs sont conservées dans `sessionStorage` et envoyées avec le lead.

## 6. Déployer

Le dossier est 100 % statique :

- **Cloudflare Pages** (cohérent avec le site actuel) : upload du dossier ou connexion Git.
- **Netlify / Vercel** : glisser-déposer le dossier.
- **Hébergement existant** : uploader les fichiers dans le répertoire de la campagne, ex. `/publicite-meta-ads/`.

Pensez à mettre `debug: false` dans `config.js` avant la mise en ligne.

Une fois le domaine final connu, remplacez `og:image` (`logo-320.png`) par une **URL absolue** dans `index.html`, sinon l'aperçu de partage ne s'affichera pas.

## 7. Personnaliser

- **Couleurs** : variables `--accent`, `--bg`, `--paper` dans `:root` (`styles.css`).
- **Logo** : remplacer `logo-320.png` (garder le même nom ou mettre à jour `index.html`).
- **Coordonnées** : `config.js` + liens `tel:` / `mailto:` dans `index.html`.
- **Textes** : directement dans `index.html`.

## 8. Dépôt Git

- **Dépôt local** : `C:\Users\Thinkpad\Documents\landingpage`
- **Dépôt distant** : https://github.com/solutionlead-mont/landingpage
- **Branche** : `main`

Pour publier une modification :

```bash
git add -A
git commit -m "Description du changement"
git push
```

Pour un déploiement automatique, connectez ce dépôt à **Cloudflare Pages** (ou activez **GitHub Pages** → branche `main`, dossier `/`).

## ⚠️ Avant la mise en ligne

- [ ] Confirmer l'offre exacte : « 30 rendez-vous en 30 jours ou vous ne payez pas », paiement au rendez-vous, exclusivité territoriale.
- [ ] Remplir `pixelId`, `webhookUrl` et `calendarUrl` dans `config.js`.
- [ ] Remplacer la vidéo de démonstration (`assets/solution-lead.mp4`) si nécessaire, en gardant le même nom.
- [ ] Faire valider `legal.html` et la politique de confidentialité (Loi 25, SMS/CRTC).
- [ ] Tester un lead de bout en bout (pixel + réception CRM + notification).
- [ ] Vérifier l'affichage mobile (le CTA collant apparaît sous 820 px).

> Les sections **Problème, Système/Garantie, Chiffres, Témoignages, FAQ et CTA final** ont été retirées de la page à la demande du client. Les styles correspondants restent dans `styles.css` : ils peuvent être réintégrés en recopiant les blocs HTML si besoin.

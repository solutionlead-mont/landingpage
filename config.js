/* ============================================================
   CONFIGURATION â€” Solution Lead / Landing Meta Ads
   Modifiez UNIQUEMENT ce fichier pour brancher la page.
   ============================================================ */

window.SL_CONFIG = {
  /* 1. Pixel Meta (Gestionnaire d'Ã©vÃ©nements â†’ Sources de donnÃ©es â†’ votre pixel) */
  pixelId: "", // ex. "1234567890123456"

  /* 2. Endpoint qui reÃ§oit les leads (GoHighLevel, Zapier, Make, n8n, CRMâ€¦) */
  webhookUrl: "", // ex. "https://services.leadconnectorhq.com/hooks/xxxxxxxx"

  /* 3. Lien de prise de rendez-vous affichÃ© aprÃ¨s l'envoi (optionnel) */
  calendarUrl: "", // ex. "https://api.leadconnectorhq.com/widget/booking/xxxxxxxx"

  /* 4. Valeur envoyÃ©e Ã  Meta avec l'Ã©vÃ©nement Lead (0 = ne pas dÃ©clarer de valeur) */
  leadValue: 0,
  currency: "CAD",

  /* 5. Consentement cookies publicitaires (Loi 25 â€” QuÃ©bec).
        true  = bandeau Accepter / Refuser, le pixel ne part qu'aprÃ¨s acceptation
        false = pixel chargÃ© immÃ©diatement (Ã  valider avec le client) */
  requireConsent: true,

  /* 6. CoordonnÃ©es affichÃ©es / utilisÃ©es en cas d'erreur */
  brandName: "Solution Lead",
  phone: "+15149185206",
  phoneDisplay: "+1 (514) 918-5206",
  email: "info@solutionlead.ca",

  /* 7. Journalisation dans la console (mettre false en production) */
  debug: true
};

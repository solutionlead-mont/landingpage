/* ============================================================
   Solution Lead — Landing Meta Ads
   Formulaire, validation, Pixel Meta, webhook CRM, consentement.
   ============================================================ */

(function () {
  "use strict";

  var CONFIG = Object.assign({
    pixelId: "",
    webhookUrl: "",
    calendarUrl: "",
    leadValue: 0,
    currency: "CAD",
    requireConsent: true,
    brandName: "Solution Lead",
    phone: "+15149185206",
    phoneDisplay: "+1 (514) 918-5206",
    email: "info@solutionlead.ca",
    debug: false
  }, window.SL_CONFIG || {});

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var form = $("#lead-form");
  var feedback = $("#form-feedback");
  var submitBtn = $("#submit-btn");
  var formCard = $("#formulaire");
  var sticky = $("#sticky-cta");
  var consentBanner = $("#consent-banner");

  var THANKS_KEY = "sl_lead";
  var pendingLead = null;

  var state = {
    sending: false,
    consent: null,          // "granted" | "denied" | null
    pixelReady: false,
    eventId: null
  };

  /* ---------- Utilitaires stockage ---------- */
  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignoré */ }
  }
  function sessionGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function sessionSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (e) { /* ignoré */ }
  }
  function sessionRemove(key) {
    try { window.sessionStorage.removeItem(key); } catch (e) { /* ignoré */ }
  }

  /* ---------- Année ---------- */
  var yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Révélations au scroll ---------- */
  function setupReveal() {
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var siblings = el.parentElement ? Array.prototype.slice.call(el.parentElement.children).filter(function (c) {
          return c.classList && c.classList.contains("reveal");
        }) : [];
        var index = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = Math.min(index * 90, 270) + "ms";
        el.classList.add("in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Compteurs ---------- */
  function setupCounters() {
    var counters = $$("[data-count]");
    if (!counters.length) return;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function render(el, value) {
      var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var suffix = el.getAttribute("data-suffix") || "";
      var formatted = new Intl.NumberFormat("fr-CA", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      }).format(value);
      el.textContent = formatted + suffix;
    }

    function animate(el) {
      var target = parseFloat(el.getAttribute("data-count")) || 0;
      if (reduced) { render(el, target); return; }
      var duration = 1500;
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var progress = Math.min((ts - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        render(el, target * eased);
        if (progress < 1) window.requestAnimationFrame(step);
        else render(el, target);
      }
      window.requestAnimationFrame(step);
    }

    if (!("IntersectionObserver" in window)) {
      counters.forEach(function (el) { render(el, parseFloat(el.getAttribute("data-count")) || 0); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        animate(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.5 });

    counters.forEach(function (el) {
      el.textContent = "0";
      io.observe(el);
    });
  }

  /* ---------- Header + CTA mobile ---------- */
  function setupScrollUI() {
    var header = $(".site-header");
    var ticking = false;

    function update() {
      ticking = false;
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 10);

      if (!sticky) return;
      var rect = formCard ? formCard.getBoundingClientRect() : null;
      var formVisible = rect && rect.top < window.innerHeight - 80 && rect.bottom > 80;
      var show = window.scrollY > 620 && !formVisible;
      sticky.classList.toggle("is-visible", show);
      sticky.setAttribute("aria-hidden", show ? "false" : "true");
    }

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Pixel Meta + consentement ---------- */
  function loadPixel() {
    if (!CONFIG.pixelId || state.pixelReady) return;
    state.pixelReady = true;

    /* Base code Meta (allégé) */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

    window.fbq("init", CONFIG.pixelId);
    window.fbq("track", "PageView");
    if (CONFIG.debug) console.info("[SL] Pixel Meta initialisé :", CONFIG.pixelId);
    flushPendingLead();
  }

  function setupConsent() {
    state.consent = storeGet("sl_consent");

    var accept = $("#consent-accept");
    var decline = $("#consent-decline");
    var manage = $("#cookie-settings");
    var hasPixel = Boolean(CONFIG.pixelId);
    var bannerEnabled = hasPixel && CONFIG.requireConsent;

    function hideBanner() {
      if (consentBanner) consentBanner.hidden = true;
    }

    if (accept) accept.addEventListener("click", function () {
      state.consent = "granted";
      storeSet("sl_consent", "granted");
      hideBanner();
      loadPixel();
    });

    if (decline) decline.addEventListener("click", function () {
      state.consent = "denied";
      storeSet("sl_consent", "denied");
      hideBanner();
    });

    if (manage) manage.addEventListener("click", function () {
      if (!bannerEnabled) return;
      if (consentBanner) consentBanner.hidden = false;
    });

    if (!hasPixel) return;
    if (!CONFIG.requireConsent || state.consent === "granted") {
      loadPixel();
      return;
    }
    if (state.consent === "denied") return;

    if (consentBanner) consentBanner.hidden = false;
  }

  /* ---------- Hash SHA-256 (correspondance avancée Meta) ---------- */
  function sha256(value) {
    if (!value || !window.crypto || !window.crypto.subtle) return Promise.resolve(null);
    return window.crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(value))
      .then(function (buffer) {
        return Array.prototype.map.call(new Uint8Array(buffer), function (b) {
          return b.toString(16).padStart(2, "0");
        }).join("");
      })
      .catch(function () { return null; });
  }

  /* ---------- Tracking UTM / clics publicitaires ---------- */
  var TRACK_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "ttclid", "msclkid"];

  function getCookie(name) {
    var match = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/([.*+?^${}()|[\]\\])/g, "\\$1") + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  }

  function captureTracking() {
    var stored = {};
    try { stored = JSON.parse(sessionGet("sl_tracking") || "{}") || {}; } catch (e) { stored = {}; }

    var params = new URLSearchParams(window.location.search);
    TRACK_KEYS.forEach(function (key) {
      var value = params.get(key);
      if (value) stored[key] = value;
    });

    if (!stored.landing_page) stored.landing_page = window.location.href;
    if (!stored.referrer) stored.referrer = document.referrer || "";
    if (!stored.first_seen) stored.first_seen = new Date().toISOString();

    sessionSet("sl_tracking", JSON.stringify(stored));
    return stored;
  }

  function getClickIds(tracking) {
    var fbc = getCookie("_fbc");
    if (!fbc && tracking.fbclid) {
      fbc = "fb.1." + Date.now() + "." + tracking.fbclid;
    }
    return {
      fbp: getCookie("_fbp"),
      fbc: fbc
    };
  }

  /* ---------- Validation ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var CA_POSTAL_RE = /^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/;
  var US_ZIP_RE = /^\d{5}(-\d{4})?$/;

  function normalizePhone(value) {
    var digits = (value || "").replace(/\D/g, "");
    if (digits.length === 11 && digits.charAt(0) === "1") digits = digits.slice(1);
    return digits;
  }

  function formatPhone(value) {
    var digits = normalizePhone(value).slice(0, 10);
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return "(" + digits.slice(0, 3) + ") " + digits.slice(3);
    return "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
  }

  function formatPostal(value) {
    var raw = (value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (/^\d+$/.test(raw)) return raw;
    if (raw.length > 3) return raw.slice(0, 3) + " " + raw.slice(3);
    return raw;
  }

  var validators = {
    firstName: function (v) {
      if (!v.trim()) return "Entrez votre prénom.";
      if (v.trim().length < 2) return "Le prénom est trop court.";
      return "";
    },
    lastName: function (v) {
      if (!v.trim()) return "Entrez votre nom.";
      if (v.trim().length < 2) return "Le nom est trop court.";
      return "";
    },
    email: function (v) {
      if (!v.trim()) return "Entrez votre courriel.";
      if (!EMAIL_RE.test(v.trim())) return "Entrez un courriel valide (ex. jean@entreprise.com).";
      return "";
    },
    company: function (v) {
      if (!v.trim()) return "Entrez le nom de votre entreprise.";
      if (v.trim().length < 2) return "Le nom de l'entreprise est trop court.";
      return "";
    },
    phone: function (v) {
      var digits = normalizePhone(v);
      if (!digits) return "Entrez votre numéro de téléphone.";
      if (digits.length !== 10) return "Entrez un numéro à 10 chiffres.";
      return "";
    },
    postalCode: function (v) {
      var value = v.trim();
      if (!value) return "Entrez votre code postal.";
      if (!CA_POSTAL_RE.test(value) && !US_ZIP_RE.test(value)) return "Entrez un code postal valide (ex. J4T 1A1).";
      return "";
    },
    qualified: function () {
      if (!$("#qualified").checked) {
        return "Désolé — nous travaillons uniquement avec des entreprises établies (250 000 $+ ou plus d'une équipe).";
      }
      return "";
    }
  };

  var fieldIds = ["firstName", "lastName", "email", "company", "phone", "postalCode", "qualified"];

  function setError(id, message) {
    var input = $("#" + id);
    var slot = $('[data-error-for="' + id + '"]');
    if (slot) slot.textContent = message || "";
    if (input && input.type !== "checkbox") {
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
  }

  function validateField(id) {
    var input = $("#" + id);
    if (!input) return "";
    var message = validators[id] ? validators[id](input.value) : "";
    setError(id, message);
    return message;
  }

  function validateAll() {
    var firstInvalid = null;
    fieldIds.forEach(function (id) {
      var message = validateField(id);
      if (message && !firstInvalid) firstInvalid = $("#" + id);
    });
    if (firstInvalid) {
      firstInvalid.focus({ preventScroll: true });
      firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return !firstInvalid;
  }

  function collectLead() {
    var phoneRaw = ($("#phone") || {}).value || "";
    var postal = (($("#postalCode") || {}).value || "").trim().toUpperCase();
    return {
      firstName: $("#firstName").value.trim(),
      lastName: $("#lastName").value.trim(),
      email: $("#email").value.trim().toLowerCase(),
      company: $("#company").value.trim(),
      phone: phoneRaw.trim(),
      phoneNormalized: normalizePhone(phoneRaw),
      postalCode: postal,
      qualified: $("#qualified").checked,
      language: "fr-CA"
    };
  }

  /* ---------- Soumission ---------- */
  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === "x" ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function setLoading(isLoading) {
    state.sending = isLoading;
    if (!submitBtn) return;
    submitBtn.disabled = isLoading;
    submitBtn.setAttribute("aria-busy", isLoading ? "true" : "false");
    var label = $(".btn-label", submitBtn);
    if (label) label.textContent = isLoading ? "Envoi en cours…" : "Vérifier si mon territoire est disponible";
  }

  function postWebhook(payload) {
    var controller = new AbortController();
    var timer = window.setTimeout(function () { controller.abort(); }, 15000);

    return fetch(CONFIG.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    }).then(function (response) {
      window.clearTimeout(timer);
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response;
    }).catch(function (error) {
      window.clearTimeout(timer);
      throw error;
    });
  }

  function trackLead(lead, eventIdOverride) {
    if (state.consent === "denied") {
      if (CONFIG.debug) console.info("[SL] Consentement refusé — événement Lead non envoyé.");
      return;
    }
    if (!state.pixelReady || typeof window.fbq !== "function") {
      if (CONFIG.debug) console.warn("[SL] Pixel non initialisé — événement Lead non envoyé.");
      return;
    }

    var eventId = eventIdOverride || state.eventId;
    var values = {
      content_name: "Landing Meta Ads",
      content_category: "rendez-vous",
      currency: CONFIG.currency
    };
    if (CONFIG.leadValue) values.value = Number(CONFIG.leadValue);

    Promise.all([
      sha256(lead.firstName.toLowerCase()),
      sha256(lead.lastName.toLowerCase()),
      sha256(lead.email),
      sha256("1" + lead.phoneNormalized),
      sha256(lead.postalCode.replace(/\s/g, "").toLowerCase()),
      sha256("ca")
    ]).then(function (hashes) {
      var advanced = {};
      if (hashes[0]) advanced.fn = hashes[0];
      if (hashes[1]) advanced.ln = hashes[1];
      if (hashes[2]) advanced.em = hashes[2];
      if (hashes[3]) advanced.ph = hashes[3];
      if (hashes[4]) advanced.zp = hashes[4];
      if (hashes[5]) advanced.country = hashes[5];

      if (Object.keys(advanced).length) {
        window.fbq("init", CONFIG.pixelId, advanced);
      }
      window.fbq("track", "Lead", values, { eventID: eventId });
      if (CONFIG.debug) console.info("[SL] Événement Lead envoyé :", values, eventId);
    }).catch(function () {
      window.fbq("track", "Lead", values, { eventID: eventId });
    });
  }

  /* ---------- Page de confirmation (merci.html) ---------- */
  function clearPendingLead() {
    pendingLead = null;
    sessionRemove(THANKS_KEY);
  }

  function flushPendingLead() {
    if (!pendingLead) return;
    if (state.consent === "denied" || !state.pixelReady) return;

    var entry = pendingLead;
    pendingLead = null;
    sessionRemove(THANKS_KEY);
    trackLead(entry.lead, entry.eventId);

    if (typeof window.fbq === "function") {
      window.fbq("trackCustom", "LeadFormSuccess");
    }
  }

  function setupVideoAutoplay() {
    var video = $("#intro-video");
    if (!video) return;

    var soundBtn = $("#video-sound");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function showSoundHint() {
      if (soundBtn && video.muted) soundBtn.hidden = false;
    }
    function hideSoundHint() {
      if (soundBtn) soundBtn.hidden = true;
    }

    if (soundBtn) {
      soundBtn.addEventListener("click", function () {
        video.muted = false;
        video.volume = 1;
        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () { /* ignoré */ });
        hideSoundHint();
      });
    }

    video.addEventListener("volumechange", function () {
      if (!video.muted) hideSoundHint();
      else if (!video.paused) showSoundHint();
    });

    if (reduced) {
      video.removeAttribute("autoplay");
      video.muted = true;
      hideSoundHint();
      return;
    }

    video.muted = true;
    var attempt = video.play();
    if (attempt && attempt.catch) {
      attempt.catch(function () { /* autoplay bloqué : l'utilisateur clique sur play */ });
    }
    showSoundHint();
  }

  function setupThankYou() {
    var stored = null;
    try { stored = JSON.parse(sessionGet(THANKS_KEY) || "null"); } catch (e) { stored = null; }

    setupVideoAutoplay();

    var nameEl = $("#thanks-name");
    if (nameEl) {
      var name = stored && stored.lead ? (stored.lead.firstName || "") : "";
      if (name) {
        nameEl.textContent = name;
      } else {
        var wrap = $("#thanks-name-wrap");
        if (wrap) wrap.hidden = true;
      }
    }

    var frame = $("#calendar-frame");
    var placeholder = $("#calendar-placeholder");
    if (frame && CONFIG.calendarUrl) {
      frame.src = CONFIG.calendarUrl;
      frame.hidden = false;
      if (placeholder) placeholder.hidden = true;
    } else if (placeholder) {
      placeholder.hidden = false;
    }

    if (stored && stored.lead) {
      pendingLead = stored;
      if (state.pixelReady) flushPendingLead();
      else if (!CONFIG.pixelId) clearPendingLead();
    }
  }

  function showError() {
    if (!feedback) return;
    feedback.innerHTML = "Une erreur est survenue pendant l'envoi. Réessayez dans un instant ou appelez-nous au " +
      '<a href="tel:' + CONFIG.phone + '">' + CONFIG.phoneDisplay + "</a>. Vos informations n'ont pas été perdues.";
  }

  function setupForm() {
    if (!form) return;

    /* Formatage en direct */
    var phoneInput = $("#phone");
    if (phoneInput) {
      phoneInput.addEventListener("input", function (e) {
        e.target.value = formatPhone(e.target.value);
      });
    }

    var postalInput = $("#postalCode");
    if (postalInput) {
      postalInput.addEventListener("input", function (e) {
        e.target.value = formatPostal(e.target.value);
      });
    }

    /* Nettoyage des erreurs à la saisie */
    fieldIds.forEach(function (id) {
      var input = $("#" + id);
      if (!input) return;
      var eventName = input.type === "checkbox" ? "change" : "input";
      input.addEventListener(eventName, function () {
        if (input.getAttribute("aria-invalid") === "true" || $('[data-error-for="' + id + '"]').textContent) {
          validateField(id);
        }
        if (feedback) feedback.textContent = "";
      });
      input.addEventListener("blur", function () {
        if (input.value || input.type === "checkbox") validateField(id);
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (state.sending) return;
      if (feedback) feedback.textContent = "";

      /* Piège à robots : on redirige sans enregistrer de lead. */
      var honey = $("#website");
      if (honey && honey.value) {
        window.location.assign("merci.html");
        return;
      }

      if (!validateAll()) {
        if (feedback) feedback.textContent = "Veuillez corriger les champs surlignés.";
        return;
      }

      var lead = collectLead();
      var tracking = captureTracking();
      var clicks = getClickIds(tracking);
      state.eventId = uuid();

      var payload = {
        source: "landing-meta-ads",
        event_name: "Lead",
        event_id: state.eventId,
        event_time: Math.floor(Date.now() / 1000),
        event_source_url: window.location.href,
        action_source: "website",
        landing_page: window.location.href,
        submitted_at: new Date().toISOString(),
        lead: lead,
        tracking: tracking,
        click_ids: clicks,
        consent: {
          advertising: state.consent === "denied" ? "denied" : (state.consent || "not_required"),
          sms: true,
          timestamp: new Date().toISOString()
        },
        user_agent: navigator.userAgent,
        page_variant: document.documentElement.getAttribute("data-variant") || "meta-ads-fr"
      };

      setLoading(true);

      var request = CONFIG.webhookUrl
        ? postWebhook(payload)
        : Promise.resolve().then(function () {
            if (CONFIG.debug) console.warn("[SL] Aucun webhookUrl configuré : lead simulé (mode démo).");
          });

      request.then(function () {
        try {
          sessionSet(THANKS_KEY, JSON.stringify({
            lead: lead,
            eventId: state.eventId,
            tracking: tracking,
            savedAt: new Date().toISOString()
          }));
        } catch (e) { /* ignoré */ }

        try {
          window.dispatchEvent(new CustomEvent("solutionlead:lead", { detail: payload }));
        } catch (e) { /* ignoré */ }

        if (CONFIG.debug) console.info("[SL] Lead enregistré — redirection vers merci.html");
        window.location.assign("merci.html");
      }).catch(function (error) {
        console.error("[SL] Échec de l'envoi du lead :", error);
        setLoading(false);
        showError();
      });
    });
  }

  /* ---------- Démarrage ---------- */
  function init() {
    setupReveal();
    setupCounters();
    setupScrollUI();
    setupConsent();
    captureTracking();

    if (document.body && document.body.getAttribute("data-page") === "merci") {
      setupThankYou();
    } else {
      setupForm();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

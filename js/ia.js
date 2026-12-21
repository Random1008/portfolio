/* =====================================================================
   ia.js — page « Assistant IA » : chat de démonstration.
   Envoie l'historique à /api/chat (relais public vers la démo de l'API IA).
   Aucune clé, aucun outil, aucune donnée personnelle n'est envoyée.
   ===================================================================== */
(function () {
  "use strict";
  const PF = window.PF || {};
  const root = document.querySelector("[data-chat]");
  if (!root) return;

  const log = root.querySelector("[data-chat-log]");
  const form = root.querySelector("[data-chat-form]");
  const input = root.querySelector("[data-chat-input]");
  const sendBtn = root.querySelector("[data-chat-send]");
  const statusEl = root.querySelector("[data-chat-status]");
  const suggestions = root.querySelector("[data-chat-suggestions]");
  // En aperçu local (Live Server, file://) le relais /api/chat n'existe pas :
  // on vise directement le relais public du site déployé.
  const IS_LOCAL = location.protocol === "file:" || /^(localhost|127\.|\[::1\]|0\.0\.0\.0$)/.test(location.hostname);
  const ENDPOINT = IS_LOCAL ? "https://portfolio.randomlab.fr/api/chat" : "/api/chat";
  const MAX_HISTORY = 10;
  const HELLO = "Bonjour. Je suis l'assistant de démonstration du portfolio de Flavio. Pose-moi une question sur ses projets, ses compétences ou son homelab — je réponds à partir d'une fiche limitée, sans accès à ses machines.";

  const history = [];
  let busy = false;

  const setStatus = (text, isError) => {
    if (!statusEl) return;
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-error", !!isError);
  };

  const scrollDown = () => { log.scrollTop = log.scrollHeight; };

  const addMessage = (role, text, extraClass) => {
    const wrap = document.createElement("div");
    wrap.className = `chat-msg is-${role}${extraClass ? " " + extraClass : ""}`;
    const meta = document.createElement("span");
    meta.className = "chat-role";
    meta.textContent = role === "user" ? "vous" : "assistant";
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    bubble.textContent = text;
    wrap.append(meta, bubble);
    log.append(wrap);
    scrollDown();
    return bubble;
  };

  const lock = (state) => {
    busy = state;
    input.disabled = state;
    if (sendBtn) sendBtn.disabled = state;
    root.classList.toggle("is-busy", state);
  };

  const ask = async (text) => {
    const message = String(text || "").trim();
    if (!message || busy) return;
    if (suggestions) suggestions.hidden = true;
    setStatus("");
    addMessage("user", message);
    history.push({ role: "user", content: message });
    input.value = "";
    input.style.height = "48px";
    lock(true);
    const pending = addMessage("assistant", "…", "is-pending");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-MAX_HISTORY) }),
        signal: ctrl.signal
      });
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      pending.closest(".chat-msg").remove();
      if (!res.ok) {
        const msg = res.status === 429
          ? "Doucement : trop de messages sur cette démonstration. Réessaie dans quelques minutes."
          : (data && data.error) ? `Démonstration indisponible : ${data.error}.` : "La démonstration est momentanément indisponible. Réessaie plus tard.";
        addMessage("assistant", msg, "is-error");
        setStatus(msg, true);
        history.pop();
      } else if (data && data.reply) {
        addMessage("assistant", data.reply);
        history.push({ role: "assistant", content: data.reply });
      } else {
        const msg = "Réponse illisible. Réessaie.";
        addMessage("assistant", msg, "is-error");
        setStatus(msg, true);
        history.pop();
      }
    } catch (err) {
      const cancelled = err && err.name === "AbortError";
      const node = log.querySelector(".chat-msg.is-pending");
      if (node) node.remove();
      const msg = cancelled ? "Le modèle n'a pas répondu à temps. Réessaie." : "Impossible de joindre la démonstration (réseau). Réessaie plus tard.";
      addMessage("assistant", msg, "is-error");
      setStatus(msg, true);
      history.pop();
    } finally {
      clearTimeout(timer);
      lock(false);
      input.focus();
    }
  };

  addMessage("assistant", HELLO);
  if (suggestions) {
    suggestions.hidden = false;
    suggestions.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-suggest]");
      if (btn) ask(btn.dataset.suggest);
    });
  }
  const autosize = () => {
    input.style.height = "48px";
    input.style.height = Math.min(input.scrollHeight + 2, 140) + "px";
  };
  input.addEventListener("input", autosize);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
})();
// Seasonal greetings for Nabeng Invoice.
// December: Merry Christmas. First week of January: Happy New Year.
(function () {
  const NI = (window.NI = window.NI || {});

  function getSeason() {
    const now = new Date();
    const month = now.getMonth(); // 0 = January, 11 = December
    const year = now.getFullYear();
    if (month === 11) return { kind: "christmas", year, key: `ni-seasonal-christmas-${year}` };
    if (month === 0 && now.getDate() <= 7) return { kind: "newyear", year, key: `ni-seasonal-newyear-${year}` };
    return null;
  }

  function applyFestiveChrome(season) {
    if (!season || season.kind !== "christmas") return;
    if (document.body.classList.contains("ni-festive-christmas")) return;
    document.body.classList.add("ni-festive-christmas");
    if (document.querySelector(".ni-seasonal-snow")) return;
    const snow = document.createElement("div");
    snow.className = "ni-seasonal-snow";
    snow.setAttribute("aria-hidden", "true");
    const flakes = ["❄", "✦", "·", "❅"];
    for (let i = 0; i < 34; i++) {
      const flake = document.createElement("span");
      flake.className = "ni-seasonal-flake";
      flake.textContent = flakes[i % flakes.length];
      flake.style.left = `${(i * 37 + 11) % 100}%`;
      flake.style.animationDuration = `${9 + (i % 9) * 1.7}s`;
      flake.style.animationDelay = `${-((i * 1.3) % 18)}s`;
      flake.style.fontSize = `${9 + (i % 5) * 3}px`;
      flake.style.opacity = `${0.28 + (i % 5) * 0.12}`;
      snow.appendChild(flake);
    }
    document.body.appendChild(snow);
  }

  function isSeasonalVisible() {
    return !!document.querySelector(".ni-seasonal-overlay");
  }

  function niShowSeasonalGreeting(options = {}) {
    const season = getSeason();
    if (!season) return false;

    applyFestiveChrome(season);

    const force = !!options.force;
    const sessionKey = `${season.key}-session`;

    try {
      if (!force && sessionStorage.getItem(sessionKey) === "shown") return false;
    } catch (_) {}

    // Don't stack overlays
    if (isSeasonalVisible()) return true;

    const isChristmas = season.kind === "christmas";
    const overlay = document.createElement("div");
    overlay.className = "ni-seasonal-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "niSeasonalTitle");

    const card = document.createElement("section");
    card.className = `ni-seasonal-card ${isChristmas ? "is-christmas" : "is-newyear"}`;
    card.innerHTML = `
      <button class="ni-seasonal-close" type="button" aria-label="Close greeting">&times;</button>
      <div class="ni-seasonal-emblem" aria-hidden="true">${isChristmas ? "🎄" : "✨"}</div>
      <p class="ni-seasonal-eyebrow">${isChristmas ? "SEASON'S GREETINGS" : "A NEW YEAR • NEW POSSIBILITIES"}</p>
      <h2 id="niSeasonalTitle">${isChristmas ? "Merry Christmas!" : "Happy New Year!"}</h2>
      <p class="ni-seasonal-message">${isChristmas
        ? "Thank you for choosing Nabeng Invoice. We appreciate your trust and wish you and your loved ones joy, peace and a wonderful festive season."
        : "Thank you for being part of the Nabeng Invoice community. May this year bring fresh opportunities, growth and success to your business."}</p>
      <div class="ni-seasonal-rule" aria-hidden="true"><span>✦</span></div>
      <p class="ni-seasonal-signoff">With appreciation, <strong>Nabeng Invoice</strong></p>
      <button class="ni-seasonal-continue" type="button">${isChristmas ? "Continue to Nabeng Invoice" : "Let's make it a great year"}</button>
    `;
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    try { sessionStorage.setItem(sessionKey, "shown"); } catch (_) {}

    const close = () => {
      try { localStorage.setItem(season.key, "shown"); } catch (_) {}
      overlay.classList.add("ni-seasonal-leaving");
      window.setTimeout(() => {
        overlay.remove();
        try {
          window.dispatchEvent(new CustomEvent("ni-seasonal-closed"));
        } catch (_) {}
      }, 220);
      document.removeEventListener("keydown", onEscape);
    };
    card.querySelector(".ni-seasonal-close").addEventListener("click", close);
    card.querySelector(".ni-seasonal-continue").addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });
    const onEscape = (event) => {
      if (event.key === "Escape" && document.body.contains(overlay)) close();
    };
    document.addEventListener("keydown", onEscape);
    return true;
  }

  function niInitSeasonal() {
    const season = getSeason();
    if (!season) return;
    applyFestiveChrome(season);
    // Show on first paint if not already dismissed this session
    niShowSeasonalGreeting();
  }

  Object.assign(NI, {
    niShowSeasonalGreeting,
    niInitSeasonal,
    niIsSeasonalVisible: isSeasonalVisible,
  });

  // Auto-run when DOM is ready (module scripts are deferred)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", niInitSeasonal);
  } else {
    niInitSeasonal();
  }
})();

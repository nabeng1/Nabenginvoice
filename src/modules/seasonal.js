// Seasonal greetings for Nabeng Invoice.
// Runs automatically in December and during the first week of January.
(function () {
  const now = new Date();
  const month = now.getMonth(); // 0 = January, 11 = December
  const year = now.getFullYear();
  const isChristmasSeason = month === 11;
  const isNewYearSeason = month === 0 && now.getDate() <= 7;
  if (!isChristmasSeason && !isNewYearSeason) return;

  // Festive logo hats (Christmas only) — UI chrome only, never on invoice PDF sheet
  if (isChristmasSeason) {
    document.body.classList.add("ni-festive-christmas");
  }

  const seasonKey = isChristmasSeason
    ? `ni-seasonal-christmas-${year}`
    : `ni-seasonal-newyear-${year}`;
  const storage = (() => {
    try { return window.localStorage; } catch (_) { return null; }
  })();

  // Decorative snow is isolated from app controls and invoice PDF content.
  if (isChristmasSeason) {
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

  let alreadyShown = false;
  try { alreadyShown = storage?.getItem(seasonKey) === "shown"; } catch (_) {}
  if (alreadyShown) return;

  const isChristmas = isChristmasSeason;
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

  const close = () => {
    try { storage?.setItem(seasonKey, "shown"); } catch (_) {}
    overlay.classList.add("ni-seasonal-leaving");
    window.setTimeout(() => overlay.remove(), 220);
  };
  card.querySelector(".ni-seasonal-close").addEventListener("click", close);
  card.querySelector(".ni-seasonal-continue").addEventListener("click", close);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) close();
  });
  const onEscape = event => {
    if (event.key === "Escape" && document.body.contains(overlay)) {
      close();
      document.removeEventListener("keydown", onEscape);
    }
  };
  document.addEventListener("keydown", onEscape);
})();

/* Team Empire cinematic login entrance. Keeps the original authentication form and handlers intact. */
(function () {
  "use strict";
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FX = window.FX || {};
  if (FX.off) return;

  function reveal(login) {
    if (!login || login.dataset.cinematicReady) return;
    const card = login.querySelector(".box");
    if (!card) return;
    login.dataset.cinematicReady = "1";
    login.classList.add("cinematic-login");

    const atmosphere = document.createElement("div");
    atmosphere.className = "login-atmosphere";
    atmosphere.setAttribute("aria-hidden", "true");
    atmosphere.innerHTML = '<div class="login-haze haze-one"></div><div class="login-haze haze-two"></div><div class="login-grain"></div><div class="login-light"></div><div class="login-particles"></div>';
    login.prepend(atmosphere);

    if (reduced) {
      login.classList.add("login-ready");
      return;
    }

    const particleLayer = atmosphere.querySelector(".login-particles");
    const count = Math.min(24, Math.max(10, Math.floor(innerWidth / 65)));
    for (let i = 0; i < count; i++) {
      const dot = document.createElement("i");
      dot.style.setProperty("--x", (Math.random() * 100) + "%");
      dot.style.setProperty("--y", (Math.random() * 100) + "%");
      dot.style.setProperty("--delay", (-Math.random() * 18) + "s");
      dot.style.setProperty("--duration", (13 + Math.random() * 13) + "s");
      dot.style.setProperty("--drift", (-24 + Math.random() * 48) + "px");
      particleLayer.appendChild(dot);
    }

    requestAnimationFrame(() => requestAnimationFrame(() => login.classList.add("login-ready")));
  }

  function check() {
    const login = document.querySelector(".login");
    if (login) reveal(login);
  }
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
  check();
})();

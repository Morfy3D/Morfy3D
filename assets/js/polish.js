(() => {
  const header = document.querySelector(".site-header");
  if (header) {
    const on = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    on(); addEventListener("scroll", on, { passive: true });
  }
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const targets = document.querySelectorAll("main > section:not(.hero):not(.hero-slicer):not(.deckra-hero):not(.labs-hero), .site-footer .footer-top");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
  targets.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
})();

/* ===== Rodada 3: animações ===== */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  // barra de progresso de leitura no topo
  const bar = document.createElement("div");
  bar.className = "read-progress"; bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  const prog = () => { const h = root.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(scrollY / h, 1) : 0})`; };
  prog(); addEventListener("scroll", prog, { passive: true }); addEventListener("resize", prog);

  // luz que acompanha o mouse nos cartões
  const SPOT = ".product-card,.lab-card,.deckra-os-card,.concept-grid article,.purchase-panel";
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest?.(SPOT);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });

  // números que sobem (estatísticas da Labs)
  const countUp = (el) => {
    const to = parseInt(el.textContent, 10);
    if (!Number.isFinite(to) || reduce) return;
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min((t - t0) / 1100, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step); else el.textContent = to;
    })(t0);
  };
  const statObs = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { statObs.unobserve(e.target); setTimeout(() => countUp(e.target), 300); }
  }), { threshold: .5 }) : null;
  const watchStats = () => document.querySelectorAll(".labs-stats strong").forEach((s) => { if (!s.dataset.w && /^\d+$/.test(s.textContent.trim())) { s.dataset.w = 1; statObs?.observe(s); } });

  if (reduce || !("IntersectionObserver" in window)) return;

  // entrada em cascata dos cartões (inclusive os criados depois pelo JavaScript)
  const ITEMS = ".product-card,.lab-card,.concept-grid article,.deckra-os-card,.use-case-tags span";
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target; io.unobserve(el);
    const i = Number(el.dataset.stagger || 0);
    setTimeout(() => {
      el.classList.add("is-in");
      setTimeout(() => el.classList.remove("pre-in", "is-in"), 900);
    }, Math.min(i, 5) * 90);
  }), { rootMargin: "0px 0px -6% 0px", threshold: .05 });
  const arm = (scope) => {
    scope.querySelectorAll?.(ITEMS).forEach((el) => {
      if (el.dataset.armed) return;
      el.dataset.armed = 1;
      const sibs = [...el.parentElement.children].filter((c) => c.matches(ITEMS));
      el.dataset.stagger = sibs.indexOf(el);
      el.classList.add("pre-in");
      io.observe(el);
    });
    watchStats();
  };
  arm(document);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.matches?.(ITEMS) ? arm(n.parentElement) : arm(n))))).observe(document.body, { childList: true, subtree: true });

  // abertura da página: textos do topo entram em sequência
  root.classList.add("intro");
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("intro-go")));
})();

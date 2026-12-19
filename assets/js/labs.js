(() => {
  const ORG = "MorfyLabs";
  // Informações editoriais de cada projeto. O que vem do GitHub (data, linguagem, descrição)
  // é atualizado ao carregar; se o GitHub estiver fora do ar, estes dados continuam valendo.
  const META = {
    Sintoniza: { kind: "app", color: "#2fd08a", icon: "radio", desc: "Rádios online do Brasil e do mundo. Última rádio ouvida, favoritas e rádios perto de você, em app Android e no site.", lang: "Kotlin", site: "https://morfylabs.github.io/Sintoniza/" },
    Deckra: { kind: "app", color: "#8c78ff", icon: "deck", desc: "Aplicativo da linha DECKRA da MORFY.", lang: "Kotlin", site: "./deckra.html" },
    ScreenFlow: { kind: "tool", color: "#ff9f43", icon: "screen", desc: "Ferramenta para Windows criada pela MORFY Labs.", lang: "C#" },
    SyntraStudio: { kind: "tool", color: "#ff5d8f", icon: "wave", desc: "Estúdio de criação em Python da MORFY Labs.", lang: "Python" },
    Morfy3D: { kind: "site", color: "#3b82f6", icon: "cube", desc: "O site da MORFY: vitrine de impressão 3D, design e criatividade.", lang: "CSS", site: "https://morfy3d.com.br" },
    FinanceFlow: { kind: "site", color: "#22c1d6", icon: "chart", desc: "Fluxo de finanças: controle de entradas e saídas direto no navegador.", lang: "JavaScript", site: "https://morfy3d.github.io/FinanceFlow/" }
  };
  const KIND = { app: "APP", site: "SITE", tool: "FERRAMENTA" };
  const LANG_COLOR = { Kotlin: "#a97bff", "C#": "#3fa34d", Python: "#3572a5", CSS: "#7b4bd6", JavaScript: "#f1e05a", HTML: "#e34c26" };
  const ICONS = {
    radio: '<path d="M4 9h16v10H4z"/><path d="M7 9l10-5"/><circle cx="9" cy="14" r="2.2"/><path d="M14 13h3M14 16h3"/>',
    deck: '<rect x="4" y="6" width="12" height="14" rx="2"/><path d="M8 3h10a2 2 0 0 1 2 2v12"/>',
    screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M9 10l2 2 4-4"/>',
    wave: '<path d="M3 12h3l2-6 3 12 3-9 2 3h5"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    code: '<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>'
  };
  const grid = document.getElementById("labs-grid");
  let repos = [];

  const ago = (iso) => {
    const d = Math.floor((Date.now() - new Date(iso)) / 864e5);
    return d <= 0 ? "hoje" : d === 1 ? "ontem" : d < 30 ? `há ${d} dias` : d < 365 ? `há ${Math.floor(d / 30)} ${Math.floor(d / 30) === 1 ? "mês" : "meses"}` : "há mais de 1 ano";
  };
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function normalize(r) {
    const m = META[r.name] || {};
    return {
      name: r.name,
      kind: m.kind || "tool",
      color: m.color || "#3b82f6",
      icon: m.icon || "code",
      desc: m.desc || r.description || "Projeto da MORFY Labs.",
      lang: r.language || m.lang || "",
      url: r.html_url || `https://github.com/${ORG}/${r.name}`,
      site: m.site || "",
      pushed: r.pushed_at || ""
    };
  }

  function card(p) {
    const lc = LANG_COLOR[p.lang] || "#8892a0";
    return `<article class="lab-card" data-kind="${p.kind}" style="--c:${p.color};--lang:${lc}">
      <div class="lab-head"><span class="lab-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.icon]}</svg></span><span class="lab-kind">${KIND[p.kind]}</span></div>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.desc)}</p>
      <div class="lab-meta">${p.lang ? `<span><i class="lab-dot"></i>${esc(p.lang)}</span>` : ""}${p.pushed ? `<span>Atualizado ${ago(p.pushed)}</span>` : ""}</div>
      <div class="lab-links">${p.site ? `<a class="is-main" href="${esc(p.site)}" ${p.site.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>Abrir <span aria-hidden="true">↗</span></a>` : ""}<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Código <span aria-hidden="true">↗</span></a></div>
    </article>`;
  }

  function render(filter = "all") {
    const list = repos.filter((p) => filter === "all" || p.kind === filter);
    grid.innerHTML = list.length ? list.map(card).join("") : '<div class="empty-state" style="grid-column:1/-1"><h3>Nada por aqui ainda</h3><p>Ainda não há projetos nesta categoria.</p></div>';
  }

  function stats() {
    const set = (k, v) => { const el = document.querySelector(`[data-stat="${k}"]`); if (el) el.textContent = v; };
    set("repos", repos.length);
    set("langs", new Set(repos.map((p) => p.lang).filter(Boolean)).size);
    const last = repos.map((p) => p.pushed).filter(Boolean).sort().pop();
    if (last) set("updated", ago(last));
  }

  // Estado inicial (sem rede): usa os dados editoriais.
  repos = Object.keys(META).map((name) => normalize({ name }));
  grid.innerHTML = '<div class="lab-skel"></div><div class="lab-skel"></div><div class="lab-skel"></div>';

  fetch(`https://api.github.com/orgs/${ORG}/repos?per_page=100&type=public`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((data) => {
      const live = data.filter((r) => !r.fork && !r.archived && r.name !== ".github");
      if (live.length) {
        repos = live.map(normalize).sort((a, b) => (b.pushed || "").localeCompare(a.pushed || ""));
      }
    })
    .catch(() => {})
    .finally(() => { stats(); render(); });

  document.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-f]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    render(b.dataset.f);
  }));

  // Rede de pontos discreta no topo da página.
  const cv = document.querySelector(".labs-net");
  if (cv && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const ctx = cv.getContext("2d"); let W = 0, H = 0;
    const N = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00006, vy: (Math.random() - .5) * .00006 }));
    const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    let last = performance.now();
    (function tick(t) {
      const dt = t - last; last = t; ctx.clearRect(0, 0, W, H);
      const P = N.map((n) => { n.x = (n.x + n.vx * dt + 1) % 1; n.y = (n.y + n.vy * dt + 1) % 1; return [n.x * W, n.y * H]; });
      const md = Math.max(120, W * .1);
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
        if (d < md) { ctx.strokeStyle = `rgba(70,170,255,${(1 - d / md) * .16})`; ctx.beginPath(); ctx.moveTo(...P[i]); ctx.lineTo(...P[j]); ctx.stroke(); }
      }
      ctx.fillStyle = "rgba(120,205,255,.4)"; P.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 6.283); ctx.fill(); });
      requestAnimationFrame(tick);
    })(last);
  }
})();

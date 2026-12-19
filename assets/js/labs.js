(() => {
  const ORG = "MorfyLabs";
  // Informações editoriais de cada projeto. O que vem do GitHub (data, linguagem, descrição)
  // é atualizado ao carregar; se o GitHub estiver fora do ar, estes dados continuam valendo.
  const META = {
    ScreenFlow: { kind: "tool", color: "#2fd0a8", icon: "screen", img: "screenflow", desc: "Compartilhamento remoto de tela, câmera e áudio, com sala de chat e voz. Para Windows.", lang: "C#", release: true },
    Deckra: { kind: "app", color: "#8c78ff", icon: "deck", img: "deckra", desc: "Software da linha de controladores DECKRA One, Plus e Pro. Controla volume por aplicativo, microfone, reprodução e equalização no Windows, com o DECKRA Mobile no Android.", lang: "Kotlin", site: "./deckra.html", download: "https://github.com/MorfyLabs/Deckra/raw/main/instalador/DECKRA-Setup.exe" },
    Sintoniza: { kind: "app", color: "#2fd08a", icon: "radio", img: "sintoniza", desc: "Rádios online do Brasil e do mundo no Android e no site: última rádio ouvida, favoritas e rádios perto de você.", lang: "Kotlin", site: "https://morfylabs.github.io/Sintoniza/", release: true },
    SyntraStudio: { kind: "tool", color: "#ff5d8f", icon: "wave", img: "syntrastudio", desc: "Controle unificado de RGB, ventoinhas, sensores e periféricos para Windows, em um só aplicativo.", lang: "Python", release: true },
    FinanceFlow: { kind: "app", color: "#22c1d6", icon: "chart", desc: "Gestão financeira e controle de estoque para pequenos negócios, na web ou no Windows.", lang: "JavaScript", site: "https://morfy3d.github.io/FinanceFlow/" }
  };
  const KIND = { app: "APP", tool: "FERRAMENTA" };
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
      img: m.img || "",
      desc: m.desc || r.description || "Projeto da MORFY Labs.",
      lang: r.language || m.lang || "",
      url: r.html_url || `https://github.com/${ORG}/${r.name}`,
      site: m.site || "",
      download: m.download || (m.release ? `https://github.com/${ORG}/${r.name}/releases/latest` : ""),
      pushed: r.pushed_at || ""
    };
  }

  function card(p) {
    const lc = LANG_COLOR[p.lang] || "#8892a0";
    const main = p.site || p.url; // o card inteiro abre o site; sem site, abre o repositório
    const ext = main.startsWith("http");
    return `<article class="lab-card" data-kind="${p.kind}" style="--c:${p.color};--lang:${lc}">
      <div class="lab-cover">${p.img ? `<img src="./assets/images/labs/${p.img}.jpg" alt="Prévia do ${esc(p.name)}" width="1400" height="467" loading="lazy">` : `<div class="lab-cover-art"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.icon]}</svg><b>${esc(p.name)}</b></div>`}<span class="lab-kind">${KIND[p.kind]}</span></div>
      <div class="lab-body">
        <h3><span class="lab-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.icon]}</svg></span><a class="lab-open" href="${esc(main)}" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${p.site ? "Abrir" : "Ver repositório de"} ${esc(p.name)}">${esc(p.name)}</a></h3>
        <p>${esc(p.desc)}</p>
        <div class="lab-meta">${p.lang ? `<span><i class="lab-dot"></i>${esc(p.lang)}</span>` : ""}${p.pushed ? `<span>Atualizado ${ago(p.pushed)}</span>` : ""}</div>
        <div class="lab-links">${p.download ? `<a class="is-main" href="${esc(p.download)}" target="_blank" rel="noopener noreferrer">Download <span aria-hidden="true">↓</span></a>` : ""}<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Repositório <span aria-hidden="true">↗</span></a></div>
      </div>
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

  // Ordem fixa de exibição; projetos novos entram no fim, do mais recente para o mais antigo.
  const ORDER = ["Deckra", "ScreenFlow", "SyntraStudio", "FinanceFlow", "Sintoniza"];
  const rank = (n) => { const i = ORDER.indexOf(n); return i < 0 ? ORDER.length : i; };
  const sortRepos = () => repos.sort((a, b) => rank(a.name) - rank(b.name) || (b.pushed || "").localeCompare(a.pushed || ""));

  // Estado inicial (sem rede): usa os dados editoriais.
  repos = Object.keys(META).map((name) => normalize({ name }));
  sortRepos();
  grid.innerHTML = '<div class="lab-skel"></div><div class="lab-skel"></div><div class="lab-skel"></div>';

  fetch(`https://api.github.com/orgs/${ORG}/repos?per_page=100&type=public`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((data) => {
      const live = data.filter((r) => !r.fork && !r.archived && r.name !== ".github" && r.name !== "Morfy3D");
      if (live.length) {
        repos = live.map(normalize);
        sortRepos();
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
    const N = Array.from({ length: 64 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - .5) * .00006, vy: (Math.random() - .5) * .00006 }));
    const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    let last = performance.now();
    (function tick(t) {
      const dt = t - last; last = t; ctx.clearRect(0, 0, W, H);
      const P = N.map((n) => { n.x = (n.x + n.vx * dt + 1) % 1; n.y = (n.y + n.vy * dt + 1) % 1; return [n.x * W, n.y * H]; });
      const md = Math.max(120, W * .1);
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
        if (d < md) { ctx.strokeStyle = `rgba(70,170,255,${(1 - d / md) * .38})`; ctx.beginPath(); ctx.moveTo(...P[i]); ctx.lineTo(...P[j]); ctx.stroke(); }
      }
      P.forEach(([x, y], i) => {
        const pulse = .55 + .45 * Math.sin(t / 900 + i);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
        g.addColorStop(0, `rgba(150,220,255,${.5 * pulse})`); g.addColorStop(1, "rgba(60,160,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(170,230,255,${.55 + .4 * pulse})`; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, 6.283); ctx.fill();
      });
      requestAnimationFrame(tick);
    })(last);
  }
})();

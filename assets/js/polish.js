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

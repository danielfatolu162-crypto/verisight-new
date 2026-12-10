// =========================================================
// VERISIGHT LANDING PAGE  -  assets/js/landing.js
// 1. Theme   2. Mobile menu   3. Header on scroll
// 4. Active link   5. 3D tilt   6. "Analyzing" sequence
// =========================================================
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- 1. THEME (dark / light) ----------
const root = document.documentElement;
const themeBtn = $("#theme-toggle");

function setTheme(theme) {
    root.dataset.theme = theme;
    const icon = $("i", themeBtn);
    if (icon) icon.className = theme === "dark" ? "fa-solid fa-moon" : "fa-solid fa-sun";
    $('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#030712" : "#eef3ff");
    try { localStorage.setItem("verisight-theme", theme); } catch { /* ignore */ }
}
let saved = null;
try { saved = localStorage.getItem("verisight-theme"); } catch { /* ignore */ }
setTheme(saved ?? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
themeBtn?.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));

// ---------- 2. MOBILE MENU ----------
const header  = $("#header");
const menuBtn = $("#menu-btn");
const links   = $("#links");
const scrim   = $("#scrim");
const desktop = matchMedia("(min-width: 1051px)");

function setMenu(open) {
    if (!menuBtn || !links) return;
    links.classList.toggle("open", open);
    header?.classList.toggle("menu-open", open);
    document.body.classList.toggle("menu-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    const icon = $("i", menuBtn);
    if (icon) icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
}
const isOpen = () => links?.classList.contains("open");

menuBtn?.addEventListener("click", () => setMenu(!isOpen()));
scrim?.addEventListener("click", () => setMenu(false));
links?.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) { setMenu(false); menuBtn.focus(); }
});
// If the window grows to desktop size (or a phone rotates), close the menu
desktop.addEventListener("change", (e) => { if (e.matches) setMenu(false); });

// ---------- 3 + 4. HEADER BACKGROUND + ACTIVE NAV LINK (on scroll) ----------
const navLinks = $$(".links a[href^='#']");
const sections = $$("main section[id]");

function updateActive() {
    if (!sections.length) return;
    const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    let current = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= innerHeight * 0.35) current = s;
    if (atBottom) current = sections[sections.length - 1];
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${current.id}`));
}
function onScroll() {
    header?.classList.toggle("scrolled", scrollY > 20);
    updateActive();
}
onScroll();
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", updateActive, { passive: true });

// ---------- 5. 3D TILT (mouse only, skipped on touch devices) ----------
const stage = $("#visual");
if (stage && !reduceMotion && matchMedia("(hover: hover)").matches) {
    const hero = $(".hero");
    let frame;
    hero?.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            stage.style.setProperty("--ry", `${x * 10}deg`);
            stage.style.setProperty("--rx", `${-y * 8}deg`);
        });
    });
    hero?.addEventListener("pointerleave", () => {
        stage.style.setProperty("--ry", "0deg");
        stage.style.setProperty("--rx", "0deg");
    });
}

// ---------- 6. "ANALYZING" SEQUENCE ----------
// Score counts up, checks tick on one by one, then the chip says "complete".
const scoreEl  = $("#score");
const chipText = $("#chip-text");
const checks   = $$(".checks li");

function finish() {
    if (chipText) chipText.textContent = "Analysis complete";
    stage?.classList.add("done");
    checks.forEach((li) => li.classList.add("on"));
}

function run() {
    const target = Number(scoreEl.dataset.target);
    const duration = 2400;
    const start = performance.now();

    function step(now) {
        const p = Math.min((now - start) / duration, 1);
        scoreEl.textContent = Math.round((1 - (1 - p) ** 3) * target);
        checks.forEach((li, i) => { if (p > (i + 1) * 0.28) li.classList.add("on"); });
        p < 1 ? requestAnimationFrame(step) : finish();
    }
    requestAnimationFrame(step);
}

if (scoreEl) {
    if (reduceMotion) { scoreEl.textContent = scoreEl.dataset.target; finish(); }
    else setTimeout(run, 1400);   // wait for the entrance animation first
}
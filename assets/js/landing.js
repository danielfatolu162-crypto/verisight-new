// =========================================================
// VERISIGHT LANDING PAGE  -  js/1-landing.js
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
    $("i", themeBtn).className = theme === "dark" ? "fa-solid fa-moon" : "fa-solid fa-sun";
    try { localStorage.setItem("verisight-theme", theme); } catch { /* ignore */ }
}
let saved = null;
try { saved = localStorage.getItem("verisight-theme"); } catch { /* ignore */ }
setTheme(saved ?? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
themeBtn.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));

// ---------- 2. MOBILE MENU ----------
const menuBtn = $("#menu-btn");
const links = $("#links");

function setMenu(open) {
    links.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    $("i", menuBtn).className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
}
menuBtn.addEventListener("click", () => setMenu(!links.classList.contains("open")));
links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

// ---------- 3. HEADER BACKGROUND ON SCROLL ----------
const header = $("#header");
const updateHeader = () => header.classList.toggle("scrolled", scrollY > 20);
updateHeader();
addEventListener("scroll", updateHeader, { passive: true });

// ---------- 4. ACTIVE NAV LINK ----------
const navLinks = $$(".links a[href^='#']");
const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
    });
}, { rootMargin: "-40% 0px -55% 0px" });
$$("main section[id]").forEach((s) => observer.observe(s));

// ---------- 5. 3D TILT (mouse only, skipped on touch devices) ----------
const stage = $("#visual");
if (!reduceMotion && matchMedia("(hover: hover)").matches) {
    const hero = $(".hero");
    let frame;
    hero.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            stage.style.setProperty("--ry", `${x * 10}deg`);
            stage.style.setProperty("--rx", `${-y * 8}deg`);
        });
    });
    hero.addEventListener("pointerleave", () => {
        stage.style.setProperty("--ry", "0deg");
        stage.style.setProperty("--rx", "0deg");
    });
}

// ---------- 6. "ANALYZING" SEQUENCE ----------
// Score counts up, checks tick on one by one, then the chip says "complete".
const scoreEl = $("#score");
const chipText = $("#chip-text");
const checks = $$(".checks li");

function finish() {
    chipText.textContent = "Analysis complete";
    stage.classList.add("done");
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

if (reduceMotion) { scoreEl.textContent = scoreEl.dataset.target; finish(); }
else setTimeout(run, 1400);   // wait for the entrance animation first
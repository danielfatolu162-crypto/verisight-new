/* =========================================================
   VeriSight AI : dashboard.js
   Greeting by time of day, user name, avatar (photo or first
   letter), theme, search, sidebar, stats, activity list.

   BACKEND LATER: everything marked "DEMO DATA" below is where
   your API results will go. The rest of the file stays the same.
   ========================================================= */
   const API_URL = "http://localhost:5000/api";
   async function loadDashboard() {
    try {

        const token = localStorage.getItem("token");

        const response = await fetch(`${API_URL}/dashboard`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        console.log(data);

    } catch (err) {
        console.error(err);
    }
}

(() => {
    "use strict";

    const USER_KEY = "verisight_user";   // localStorage key for the logged-in user
    const THEME_KEY = "verisight_theme"; // localStorage key for dark / light
    const SIGNIN_PAGE = "../auth/signin.html";

    /* =====================================================
       1. DEMO DATA  (replace with your API later)
       ===================================================== */

    // Used only when nobody is saved in localStorage yet.
    const DEMO_USER = {
        fullName: "Daniel Okafor",
        email: "daniel@example.com",
        avatarUrl: "" // leave empty to show the first letter of the name
    };

    const DASHBOARD_DATA = {
        stats: {
            totalAnalyses: { value: 124, decimals: 0, suffix: "",  trend: "+12%",  note: "12 new analyses today", spark: [8, 12, 9, 14, 13, 18, 16, 22, 20, 27] },
            aiImages:      { value: 46,  decimals: 0, suffix: "",  trend: "+6%",   note: "Detected this week",    spark: [10, 7, 12, 9, 15, 11, 14, 10, 16, 13] },
            humanContent:  { value: 78,  decimals: 0, suffix: "",  trend: "+8%",   note: "Verified authentic",    spark: [6, 9, 8, 12, 11, 15, 14, 18, 17, 21] },
            accuracy:      { value: 98.4, decimals: 1, suffix: "%", trend: "98.4%", note: "AI Detection Engine",   spark: [95, 96, 95.5, 97, 96.8, 98, 97.6, 98.2, 98.1, 98.4] }
        },
        usage: { used: 73, limit: 100, plan: "Free" },
        activity: [
            { name: "portrait.png",     type: "image",    label: "Image",    time: "2 mins ago",  verdict: "Likely AI",    score: 94 },
            { name: "essay.pdf",        type: "document", label: "Document", time: "10 mins ago", verdict: "Likely Human", score: 8 },
            { name: "sample_video.mp4", type: "video",    label: "Video",    time: "1 hour ago",  verdict: "AI Generated", score: 96 },
            { name: "article.txt",      type: "text",     label: "Text",     time: "Yesterday",   verdict: "Likely Human", score: 6 }
        ]
    };

    /* =====================================================
       2. SMALL HELPERS
       ===================================================== */

    const $ = (selector, parent = document) => parent.querySelector(selector);

    // Creates an element and sets its text safely (no HTML injection)
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function showToast(message) {
        const toast = $("#toast");
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("show"), 3000);
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* =====================================================
       3. USER, GREETING AND AVATAR
       ===================================================== */

    function getUser() {
        // TODO (backend): fetch the real user here, for example from /api/auth/me
        let saved = {};
        try {
            saved = JSON.parse(localStorage.getItem(USER_KEY)) || {};
        } catch (error) {
            saved = {};
        }
        return { ...DEMO_USER, ...saved };
    }

    // Morning until 11:59, afternoon until 4:59 pm, evening after that
    function getGreeting(date = new Date()) {
        const hour = date.getHours();
        if (hour < 12) return "Good Morning";
        if (hour < 17) return "Good Afternoon";
        return "Good Evening";
    }

    function getFirstName(fullName) {
        const first = (fullName || "").trim().split(/\s+/)[0];
        return first || "there";
    }

    // First letter of the name, in capitals (works with any language)
    function getInitial(fullName) {
        const first = Array.from((fullName || "").trim())[0];
        return first ? first.toUpperCase() : "?";
    }

    // Puts the photo in the avatar, or the first letter if there is no photo
    function renderAvatar(container, user) {
        container.textContent = getInitial(user.fullName);

        if (user.avatarUrl) {
            const img = document.createElement("img");
            img.alt = "";
            img.addEventListener("load", () => container.replaceChildren(img));
            // If the photo fails to load, the letter simply stays
            img.src = user.avatarUrl;
        }
    }

    function renderUser() {
        const user = getUser();
        const firstName = getFirstName(user.fullName);

        $("#topUserName").textContent = firstName;
        $("#heroName").textContent = firstName;
        $("#menuFullName").textContent = user.fullName || firstName;
        $("#menuEmail").textContent = user.email || "";
        renderAvatar($("#topAvatar"), user);
    }

    function renderGreeting() {
        $("#greeting").textContent = getGreeting();
    }

    /* =====================================================
       4. STATS, SPARKLINES AND USAGE
       ===================================================== */

    // Draws a smooth line from a list of numbers
    function sparkline(values, width = 96, height = 38, pad = 3) {
        const min = Math.min(...values);
        const max = Math.max(...values);
        const span = max - min || 1;
        const step = (width - pad * 2) / (values.length - 1);
        const points = values.map((v, i) => [pad + i * step, height - pad - ((v - min) / span) * (height - pad * 2)]);

        let d = `M${points[0][0]},${points[0][1]}`;
        for (let i = 1; i < points.length; i++) {
            const [x0, y0] = points[i - 1];
            const [x1, y1] = points[i];
            const mid = (x0 + x1) / 2;
            d += ` C${mid},${y0} ${mid},${y1} ${x1},${y1}`;
        }

        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "2.5");
        path.setAttribute("stroke-linecap", "round");
        svg.appendChild(path);
        return svg;
    }

    // Counts a number up from 0
    function countUp(node, target, decimals, suffix) {
        const format = (n) => n.toFixed(decimals) + suffix;

        if (prefersReducedMotion) {
            node.textContent = format(target);
            return;
        }

        const duration = 900;
        const start = performance.now();

        function frame(now) {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            node.textContent = format(target * eased);
            if (progress < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }

    function renderStats() {
        Object.entries(DASHBOARD_DATA.stats).forEach(([id, stat]) => {
            const valueNode = document.getElementById(id);
            if (!valueNode) return;

            const card = valueNode.closest(".stat-card");
            $(".trend-text", card).textContent = stat.trend;
            $("small", card).textContent = stat.note;

            const spark = $(".spark", card);
            spark.replaceChildren(sparkline(stat.spark));

            countUp(valueNode, stat.value, stat.decimals, stat.suffix);
        });
    }

    function renderUsage() {
        const { used, limit, plan } = DASHBOARD_DATA.usage;
        const percent = Math.min(100, Math.round((used / limit) * 100));

        $("#planName").textContent = `(${plan} Plan)`;
        $("#usageUsed").textContent = used;
        $("#usageLimit").textContent = limit;
        $("#usagePercent").textContent = `${percent}%`;
        $("#usageBar").setAttribute("aria-valuenow", percent);

        // Small delay so the bar animates from 0
        setTimeout(() => { $("#usageFill").style.width = `${percent}%`; }, 100);
    }

    /* =====================================================
       5. RECENT ACTIVITY  (with search)
       ===================================================== */

    const TYPE_ICONS = {
        image: "fa-regular fa-image",
        document: "fa-regular fa-file-lines",
        video: "fa-regular fa-circle-play",
        text: "fa-solid fa-align-left"
    };

    function activityRow(item) {
        const row = el("li");

        const icon = el("div", "act-icon");
        icon.appendChild(el("i", TYPE_ICONS[item.type] || TYPE_ICONS.document));

        const info = el("div", "act-info");
        info.appendChild(el("strong", "", item.name));
        info.appendChild(el("small", "", `${item.label} \u2022 ${item.time}`));

        const isHuman = item.verdict.toLowerCase().includes("human");
        const verdict = el("span", `verdict ${isHuman ? "good" : "bad"}`, item.verdict);
        const score = el("span", "score", `${item.score}%`);

        const more = el("button", "more-btn");
        more.type = "button";
        more.setAttribute("aria-label", `More options for ${item.name}`);
        more.appendChild(el("i", "fa-solid fa-ellipsis"));
        more.addEventListener("click", () => showToast("Report details are coming soon."));

        row.append(icon, info, verdict, score, more);
        return row;
    }

    function renderActivity(query = "") {
        const list = $("#activityList");
        const empty = $("#activityEmpty");
        const term = query.trim().toLowerCase();

        const items = DASHBOARD_DATA.activity.filter((item) =>
            !term || [item.name, item.label, item.verdict].some((text) => text.toLowerCase().includes(term))
        );

        list.replaceChildren(...items.map(activityRow));

        empty.hidden = items.length > 0;
        if (!items.length) empty.textContent = `No results for "${query.trim()}"`;
    }

    /* =====================================================
       6. THEME (dark / light)
       ===================================================== */

    function toggleTheme() {
        const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
        document.documentElement.dataset.theme = next;
        try {
            localStorage.setItem(THEME_KEY, next);
        } catch (error) { /* storage blocked: theme just won't be remembered */ }
    }

    /* =====================================================
       7. SIDEBAR, MENUS, SEARCH SHORTCUT, LOGOUT
       ===================================================== */

    function setupSidebar() {
        const body = document.body;
        const isMobile = () => window.matchMedia("(max-width: 900px)").matches;

        $("#menuBtn").addEventListener("click", () => {
            body.classList.toggle(isMobile() ? "sidebar-open" : "sidebar-collapsed");
        });

        $("#overlay").addEventListener("click", () => body.classList.remove("sidebar-open"));

        // Close the drawer after choosing a link on a phone
        document.querySelectorAll("#sidebar .nav-link").forEach((link) =>
            link.addEventListener("click", () => body.classList.remove("sidebar-open"))
        );
    }

    function setupUserMenu() {
        const button = $("#userBtn");
        const menu = $("#userMenu");

        function close() {
            menu.hidden = true;
            button.setAttribute("aria-expanded", "false");
        }

        button.addEventListener("click", (event) => {
            event.stopPropagation();
            const open = menu.hidden;
            menu.hidden = !open;
            button.setAttribute("aria-expanded", String(open));
        });

        document.addEventListener("click", (event) => {
            if (!menu.hidden && !menu.contains(event.target)) close();
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                close();
                document.body.classList.remove("sidebar-open");
            }
        });
    }

    function logout() {
        try {
            localStorage.removeItem(USER_KEY);
            // TODO (backend): also tell the server to end the session / clear the token
        } catch (error) { /* ignore */ }
        window.location.href = SIGNIN_PAGE;
    }

    function setupSearch() {
        const input = $("#searchInput");

        input.addEventListener("input", () => renderActivity(input.value));

        // Ctrl + K (or Cmd + K on Mac) jumps to the search box
        document.addEventListener("keydown", (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
                event.preventDefault();
                input.focus();
                input.select();
            }
        });

        input.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                input.value = "";
                renderActivity("");
                input.blur();
            }
        });
    }

    /* =====================================================
       8. START
       ===================================================== */
       loadDashboard();

    document.addEventListener("DOMContentLoaded", () => {
        renderUser();
        renderGreeting();
        setInterval(renderGreeting, 60 * 1000); // keeps the greeting right if the page stays open

        renderStats();
        renderUsage();
        renderActivity();

        setupSidebar();
        setupUserMenu();
        setupSearch();

        $("#themeToggle").addEventListener("click", toggleTheme);
        $("#menuTheme").addEventListener("click", toggleTheme);
        $("#logoutBtn").addEventListener("click", logout);
        $("#menuLogout").addEventListener("click", logout);

        $("#bellBtn").addEventListener("click", (event) => {
            event.currentTarget.classList.remove("has-unread");
            showToast("You're all caught up.");
        });
    });
})();
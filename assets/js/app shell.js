/* =========================================================
   VeriSight AI : app-shell.js
   Code that EVERY signed-in page shares:
   user name + avatar, theme, sidebar, user menu, logout,
   notification bell and the Ctrl + K search shortcut.

   Load it BEFORE the page's own script:
     <script src="../../assets/js/app-shell.js"></script>
     <script src="../../assets/js/dashboard.js"></script>

   BACKEND LATER: getUser() is the one place that needs your API.
   ========================================================= */

(() => {
    "use strict";

    const USER_KEY = "verisight_user";   // localStorage key for the logged-in user
    const THEME_KEY = "verisight_theme"; // localStorage key for dark / light
    const SIGNIN_PAGE = "../auth/signin.html";
    const HISTORY_PAGE = "../history/history.html";

    // Used only when nobody is saved in localStorage yet (DEMO DATA).
    const DEMO_USER = {
        fullName: "Daniel Okafor",
        email: "daniel@example.com",
        avatarUrl: "", // leave empty to show the first letter of the name
        plan: "Free"
    };

    /* ---------- Plan rules (frontend only for now) ---------- */

    // TODO (backend): enforce these on your server too. A browser can always be edited.
    const ENFORCE_PLANS = true;            // set to false while designing, to unlock everything
    const FREE_MONTHLY_LIMIT = 50;         // Free plan: analyses per month
    const FREE_KINDS = ["image", "audio"]; // Free plan: what it can analyze
    const LOCAL_HISTORY_KEY = "verisight_history_local"; // analyses finished in this browser

    /* ---------- Small helpers ---------- */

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
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("show"), 3000);
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- User, name and avatar ---------- */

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

        const setText = (selector, text) => {
            const node = $(selector);
            if (node) node.textContent = text;
        };

        setText("#topUserName", firstName);
        setText("#heroName", firstName); // only exists on the dashboard
        setText("#menuFullName", user.fullName || firstName);
        setText("#menuEmail", user.email || "");

        const avatar = $("#topAvatar");
        if (avatar) renderAvatar(avatar, user);
    }

    /* ---------- Plan helpers ---------- */

    function getPlan() {
        return String(getUser().plan || "Free").toLowerCase() === "premium" ? "premium" : "free";
    }

    // How many image / audio analyses were finished this calendar month
    function monthlyUsage(now = new Date()) {
        const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        try {
            const list = JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY));
            if (!Array.isArray(list)) return 0;
            return list.filter((item) => FREE_KINDS.includes(item.kind) && String(item.date).startsWith(prefix)).length;
        } catch (error) {
            return 0;
        }
    }

    function nextResetDate(now = new Date()) {
        return new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }

    // { allowed: true } or { allowed: false, reason: "feature" | "limit" }
    function checkAccess(kind) {
        if (!ENFORCE_PLANS || getPlan() === "premium") return { allowed: true };
        if (!FREE_KINDS.includes(kind)) return { allowed: false, reason: "feature" };
        if (monthlyUsage() >= FREE_MONTHLY_LIMIT) return { allowed: false, reason: "limit" };
        return { allowed: true };
    }

    // Plan name under the user's name, and no "Upgrade" card for Premium users
    function applyPlanUI() {
        const premium = getPlan() === "premium";
        const label = $("#topUserPlan");
        if (label) label.textContent = premium ? "Premium Plan" : "Free Plan";

        const upgrade = $(".side-upgrade");
        if (upgrade) upgrade.hidden = premium;
    }

    /* ---------- Theme (dark / light) ---------- */

    function toggleTheme() {
        const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
        document.documentElement.dataset.theme = next;
        try {
            localStorage.setItem(THEME_KEY, next);
        } catch (error) { /* storage blocked: theme just won't be remembered */ }
    }

    /* ---------- Sidebar ---------- */

    function setupSidebar() {
        const body = document.body;
        const isMobile = () => window.matchMedia("(max-width: 900px)").matches;

        $("#menuBtn")?.addEventListener("click", () => {
            body.classList.toggle(isMobile() ? "sidebar-open" : "sidebar-collapsed");
        });

        $("#overlay")?.addEventListener("click", () => body.classList.remove("sidebar-open"));

        // Close the drawer after choosing a link on a phone
        document.querySelectorAll("#sidebar .nav-link").forEach((link) =>
            link.addEventListener("click", () => body.classList.remove("sidebar-open"))
        );
    }

    /* ---------- User menu ---------- */

    function setupUserMenu() {
        const button = $("#userBtn");
        const menu = $("#userMenu");
        if (!button || !menu) return;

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

    /* ---------- Search box (Ctrl + K) ---------- */

    function setupSearch() {
        const input = $("#searchInput");
        if (!input) return;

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
                input.dispatchEvent(new Event("input")); // lets a page's own filter reset
                input.blur();
            }

            // On pages marked <body data-search-nav>, Enter searches your history
            if (event.key === "Enter" && "searchNav" in document.body.dataset && input.value.trim()) {
                window.location.href = `${HISTORY_PAGE}?q=${encodeURIComponent(input.value.trim())}`;
            }
        });
    }

    /* ---------- Start ---------- */

    function init() {
        renderUser();
        applyPlanUI();
        setupSidebar();
        setupUserMenu();
        setupSearch();

        $("#themeToggle")?.addEventListener("click", toggleTheme);
        $("#menuTheme")?.addEventListener("click", toggleTheme);
        $("#logoutBtn")?.addEventListener("click", logout);
        $("#menuLogout")?.addEventListener("click", logout);

        $("#bellBtn")?.addEventListener("click", (event) => {
            event.currentTarget.classList.remove("has-unread");
            showToast("You're all caught up.");
        });
    }

    // Pages use these through window.VeriSight
    window.VeriSight = {
        $, el, showToast, getUser, getFirstName, getInitial, prefersReducedMotion,
        getPlan, monthlyUsage, nextResetDate, checkAccess, applyPlanUI, FREE_MONTHLY_LIMIT
    };

    document.addEventListener("DOMContentLoaded", init);
})();
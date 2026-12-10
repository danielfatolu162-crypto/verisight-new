/* =========================================================
   VeriSight AI : history.js
   History page: the list, search, filters, sorting, pagination,
   delete (with Undo), and CSV export.
   (User, theme, sidebar and menus live in app-shell.js)

   WHERE THE LIST COMES FROM (for now):
   1. analyses you finished on the Analyzing page (saved in localStorage)
   2. 125 demo analyses made by buildDemoData() below

   BACKEND LATER: look for "TODO (backend)". Load the list from
   your API, and delete / export through your API too.
   ========================================================= */

(() => {
    "use strict";

    const { $, el, showToast } = window.VeriSight;

    /* =====================================================
       1. SETTINGS
       ===================================================== */

    const LOCAL_KEY = "verisight_history_local";      // written by analyzing.js
    const DELETED_KEY = "verisight_history_deleted";  // ids you deleted (demo mode)
    const ANALYZE_PAGE = "../analyze/analyze.html";
    const REPORT_PAGE = "../results/result.html";

    const PAGE_SIZE = 5;       // rows per page (the mockup shows 5)
    const UNDO_SECONDS = 6;    // how long the Undo button stays

    // TODO (backend): the accuracy comes from your server
    const META = { accuracy: 98 };

    const KINDS = {
        image: { label: "Image", icon: "fa-regular fa-image" },
        video: { label: "Video", icon: "fa-solid fa-video" },
        audio: { label: "Audio", icon: "fa-solid fa-microphone" },
        text:  { label: "Text",  icon: "fa-regular fa-file-lines" }
    };

    /* =====================================================
       2. DEMO DATA (125 analyses: 81 AI, 44 human)
       ===================================================== */

    function addDays(iso, days) {
        const [y, m, d] = iso.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
    }

    function buildDemoData() {
        // The first five match the mockup exactly
        const items = [
            { name: "portrait.png",   kind: "image", size: 2516582,  verdict: "AI Generated", score: 94, date: "2026-12-08" },
            { name: "lecture.mp4",    kind: "video", size: 15728640, verdict: "Human",        score: 12, date: "2026-12-08" },
            { name: "voice.wav",      kind: "audio", size: 8598323,  verdict: "AI Generated", score: 91, date: "2026-12-07" },
            { name: "assignment.pdf", kind: "text",  size: 1363149,  verdict: "Human",        score: 6,  date: "2026-12-06" },
            { name: "selfie.png",     kind: "image", size: 4928307,  verdict: "AI Generated", score: 97, date: "2026-12-05" }
        ];

        // A small seeded random generator, so the demo list is the same on every visit
        let seed = 20261208;
        const rand = () => {
            seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const pick = (list) => list[Math.floor(rand() * list.length)];

        const pools = {
            image: { names: ["landscape", "profile_photo", "product_shot", "poster", "artwork", "street_view", "logo_concept", "banner"], exts: ["png", "jpg", "webp"], min: 0.3, max: 6 },
            video: { names: ["interview", "promo_clip", "tutorial", "news_report", "demo_reel", "vlog"], exts: ["mp4", "mov"], min: 8, max: 90 },
            audio: { names: ["podcast_intro", "voice_note", "interview_audio", "song_demo", "narration"], exts: ["wav", "mp3"], min: 1, max: 20 },
            text:  { names: ["essay", "report", "article", "assignment", "blog_post", "cover_letter"], exts: ["pdf", "docx", "txt"], min: 0.02, max: 2 }
        };

        // Exactly 78 AI and 42 human among the other 120
        const flags = [...Array(78).fill(true), ...Array(42).fill(false)];
        for (let i = flags.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [flags[i], flags[j]] = [flags[j], flags[i]];
        }

        let date = "2026-12-05";
        flags.forEach((isAi) => {
            date = addDays(date, -Math.floor(rand() * 2)); // 0 or 1 day further back
            const roll = rand();
            const kind = roll < 0.45 ? "image" : roll < 0.65 ? "video" : roll < 0.8 ? "audio" : "text";
            const pool = pools[kind];

            const score = isAi ? Math.round(58 + rand() * 41) : Math.round(3 + rand() * 35);
            const verdict = isAi ? (score >= 90 ? "AI Generated" : "Likely AI") : (score <= 25 ? "Human" : "Likely Human");

            items.push({
                name: `${pick(pool.names)}_${10 + Math.floor(rand() * 89)}.${pick(pool.exts)}`,
                kind,
                size: Math.round((pool.min + rand() * (pool.max - pool.min)) * 1024 * 1024),
                verdict,
                score,
                date
            });
        });

        return items.map((item, index) => ({
            ...item,
            id: `demo-${String(index + 1).padStart(3, "0")}`,
            unit: "bytes",
            status: "completed"
        }));
    }

    /* =====================================================
       3. STORAGE (finished analyses + deleted ids)
       ===================================================== */

    function readList(key) {
        try {
            const list = JSON.parse(localStorage.getItem(key));
            return Array.isArray(list) ? list : [];
        } catch (error) {
            return [];
        }
    }

    function saveDeleted() {
        try {
            localStorage.setItem(DELETED_KEY, JSON.stringify([...state.deleted]));
        } catch (error) { /* storage blocked: deletes last until you leave the page */ }
    }

    /* =====================================================
       4. STATE
       ===================================================== */

    const state = {
        // TODO (backend): load this from your API instead
        all: [...readList(LOCAL_KEY), ...buildDemoData()].map((item, index) => ({ ...item, order: index })),
        deleted: new Set(readList(DELETED_KEY)),
        query: "",
        type: "all",
        result: "all", // all | ai | human
        sort: "newest",
        page: 1
    };

    const body = $("#historyBody");
    const filterSearch = $("#filterSearch");
    const topSearch = $("#searchInput");

    /* =====================================================
       5. SMALL HELPERS
       ===================================================== */

    const liveItems = () => state.all.filter((item) => !state.deleted.has(item.id));

    // "ai", "human", "mixed" or "none" (not finished)
    function toneOf(item) {
        if (item.status !== "completed") return "none";
        const verdict = String(item.verdict).toLowerCase();
        if (verdict.includes("human")) return "human";
        if (/\bai\b/.test(verdict)) return "ai";
        return "mixed";
    }

    function sizeText(item) {
        if (item.unit === "chars") return `${Number(item.size).toLocaleString()} chars`;
        const bytes = Number(item.size) || 0;
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        const mb = bytes / (1024 * 1024);
        return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
    }

    function dateText(iso) {
        const date = new Date(`${iso}T12:00:00`);
        return Number.isNaN(date.getTime())
            ? iso
            : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    const scoreOf = (item) => (item.status === "completed" && Number.isFinite(item.score) ? item.score : -1);

    // Like showToast, but also clears the Undo state
    function notify(message) {
        $("#toast").classList.remove("has-action");
        showToast(message);
    }

    /* =====================================================
       6. FILTER + SORT
       ===================================================== */

    function getVisible() {
        const term = state.query.trim().toLowerCase();

        const list = liveItems().filter((item) => {
            if (state.type !== "all" && item.kind !== state.type) return false;
            if (state.result !== "all" && toneOf(item) !== state.result) return false;
            if (!term) return true;
            const haystack = `${item.name} ${item.verdict} ${(KINDS[item.kind] || {}).label || ""}`.toLowerCase();
            return haystack.includes(term);
        });

        const sorters = {
            newest:     (a, b) => b.date.localeCompare(a.date) || a.order - b.order,
            oldest:     (a, b) => a.date.localeCompare(b.date) || b.order - a.order,
            confidence: (a, b) => scoreOf(b) - scoreOf(a) || a.order - b.order
        };
        return list.sort(sorters[state.sort] || sorters.newest);
    }

    /* =====================================================
       7. DRAWING THE PAGE
       ===================================================== */

    function renderStats() {
        const items = liveItems();
        $("#statTotal").textContent = items.length.toLocaleString();
        $("#statAi").textContent = items.filter((i) => toneOf(i) === "ai").length.toLocaleString();
        $("#statHuman").textContent = items.filter((i) => toneOf(i) === "human").length.toLocaleString();
        $("#statAccuracy").textContent = `${META.accuracy}%`;

        document.querySelectorAll("button.h-stat").forEach((card) =>
            card.setAttribute("aria-pressed", String(card.dataset.result === state.result))
        );
    }

    function cell(label, className) {
        const td = el("td", className);
        if (label) td.dataset.label = label;
        return td;
    }

    function badgeFor(item) {
        const tone = toneOf(item);
        if (tone === "none") return el("span", "muted", "\u2014");

        const icons = { ai: "fa-solid fa-robot", human: "fa-solid fa-user", mixed: "fa-solid fa-circle-half-stroke" };
        const badge = el("span", `badge ${tone}`);
        badge.append(el("i", icons[tone]), document.createTextNode(item.verdict));
        return badge;
    }

    function statusFor(item) {
        const map = {
            completed:  { icon: "fa-regular fa-circle-check", text: "Completed" },
            processing: { icon: "fa-solid fa-circle-notch fa-spin", text: "Processing" },
            failed:     { icon: "fa-solid fa-circle-exclamation", text: "Failed" }
        };
        const info = map[item.status] || map.completed;
        const chip = el("span", `status ${map[item.status] ? item.status : "completed"}`);
        chip.append(el("i", info.icon), document.createTextNode(info.text));
        return chip;
    }

    function row(item) {
        const kind = KINDS[item.kind] || KINDS.text;
        const done = item.status === "completed";
        const tr = el("tr");
        tr.dataset.id = item.id;

        // File
        const fileCell = cell("", "cell-file");
        const info = el("div", "file-info");
        const tile = el("span", "file-tile");
        tile.appendChild(el("i", kind.icon));
        const text = el("div");
        const name = el("h4", "", item.name);
        name.title = item.name;
        text.append(name, el("small", "", sizeText(item)));
        info.append(tile, text);
        fileCell.appendChild(info);

        // Type, result, confidence, date, status
        const typeCell = cell("Type");
        typeCell.appendChild(el("span", `type-chip ${item.kind}`, kind.label));

        const resultCell = cell("Result");
        resultCell.appendChild(badgeFor(item));

        const scoreCell = cell("Confidence", "");
        scoreCell.textContent = done && scoreOf(item) >= 0 ? `${item.score}%` : "\u2014";

        const dateCell = cell("Date");
        dateCell.textContent = dateText(item.date);

        const statusCell = cell("Status");
        statusCell.appendChild(statusFor(item));

        // Actions
        const actionCell = cell("", "actions-cell");

        const view = el("a", `icon-action${done ? "" : " is-off"}`);
        view.href = `${REPORT_PAGE}?id=${encodeURIComponent(item.id)}`;
        view.setAttribute("aria-label", `View report for ${item.name}`);
        view.title = "View report";
        view.appendChild(el("i", "fa-solid fa-eye"));

        const del = el("button", "icon-action delete");
        del.type = "button";
        del.dataset.delete = item.id;
        del.setAttribute("aria-label", `Delete ${item.name}`);
        del.title = "Delete";
        del.appendChild(el("i", "fa-solid fa-trash"));

        actionCell.append(view, del);

        tr.append(fileCell, typeCell, resultCell, scoreCell, dateCell, statusCell, actionCell);
        return tr;
    }

    // Which page numbers to show, with "..." for gaps
    function pageNumbers(current, total) {
        const wanted = new Set([1, total, current - 1, current, current + 1]);
        if (current <= 3) [1, 2, 3, 4].forEach((n) => wanted.add(n));
        if (current >= total - 2) [total - 3, total - 2, total - 1, total].forEach((n) => wanted.add(n));

        const sorted = [...wanted].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
        const out = [];
        sorted.forEach((n, i) => {
            if (i > 0 && n - sorted[i - 1] > 1) out.push("...");
            out.push(n);
        });
        return out;
    }

    function pageButton({ label, icon, iconAfter, page, disabled, active }) {
        const btn = el("button", `page-btn${active ? " active" : ""}`);
        btn.type = "button";
        btn.dataset.page = page;
        btn.disabled = Boolean(disabled);
        if (active) btn.setAttribute("aria-current", "page");

        if (icon && !iconAfter) btn.appendChild(el("i", icon));
        if (label) btn.appendChild(el("span", icon ? "page-label" : "", label));
        if (icon && iconAfter) btn.appendChild(el("i", icon));
        if (!icon) btn.setAttribute("aria-label", `Page ${label}`);
        return btn;
    }

    function renderPagination(pages) {
        const nav = $("#pagination");
        const buttons = [pageButton({ label: "Previous", icon: "fa-solid fa-chevron-left", page: state.page - 1, disabled: state.page <= 1 })];

        pageNumbers(state.page, pages).forEach((n) => {
            buttons.push(
                n === "..."
                    ? el("span", "page-dots", "\u2026")
                    : pageButton({ label: String(n), page: n, active: n === state.page })
            );
        });

        buttons.push(pageButton({ label: "Next", icon: "fa-solid fa-chevron-right", iconAfter: true, page: state.page + 1, disabled: state.page >= pages }));
        nav.replaceChildren(...buttons);
    }

    function renderEmpty(hasHistory) {
        $("#emptyIcon").className = hasHistory ? "fa-solid fa-magnifying-glass" : "fa-solid fa-folder-open";
        $("#emptyTitle").textContent = hasHistory ? "No Results Found" : "No Analysis History Yet";
        $("#emptyText").textContent = hasHistory
            ? "Nothing matches your search or filters. Try something different, or clear them."
            : "Start your first AI detection and every completed scan will appear here.";
        $("#emptyStart").hidden = hasHistory;
        $("#clearFilters").hidden = !hasHistory;
    }

    function render() {
        renderStats();

        const hasHistory = liveItems().length > 0;
        const list = getVisible();
        const hasRows = list.length > 0;

        $("#filterBar").hidden = !hasHistory;
        $("#tableWrap").hidden = !hasRows;
        $("#paginationRow").hidden = !hasRows;
        $("#emptyState").hidden = hasRows;
        $("#exportBtn").disabled = !hasRows;
        if (!hasRows) renderEmpty(hasHistory);

        const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
        state.page = Math.min(Math.max(state.page, 1), pages);

        const start = (state.page - 1) * PAGE_SIZE;
        const pageItems = list.slice(start, start + PAGE_SIZE);
        body.replaceChildren(...pageItems.map(row));

        $("#pageSummary").textContent = hasRows
            ? `Showing ${start + 1}\u2013${start + pageItems.length} of ${list.length.toLocaleString()} analyses`
            : "";
        renderPagination(pages);
    }

    /* =====================================================
       8. SEARCH, FILTERS AND PAGES
       ===================================================== */

    // The top bar search and the filename search share one value
    function setQuery(value, source) {
        state.query = value;
        [filterSearch, topSearch].forEach((input) => {
            if (input !== source && input.value !== value) input.value = value;
        });
        state.page = 1;
        render();
    }

    function clearFilters() {
        state.type = "all";
        state.result = "all";
        state.sort = "newest";
        $("#typeFilter").value = "all";
        $("#sortSelect").value = "newest";
        setQuery("", null);
    }

    function setupControls() {
        filterSearch.addEventListener("input", () => setQuery(filterSearch.value, filterSearch));
        topSearch.addEventListener("input", () => setQuery(topSearch.value, topSearch));

        $("#typeFilter").addEventListener("change", (event) => {
            state.type = event.target.value;
            state.page = 1;
            render();
        });

        $("#sortSelect").addEventListener("change", (event) => {
            state.sort = event.target.value;
            state.page = 1;
            render();
        });

        // Click a stat card to filter. Click the active one again to show everything.
        document.querySelectorAll("button.h-stat").forEach((card) =>
            card.addEventListener("click", () => {
                const wanted = card.dataset.result;
                state.result = state.result === wanted ? "all" : wanted;
                state.page = 1;
                render();
            })
        );

        $("#pagination").addEventListener("click", (event) => {
            const button = event.target.closest("[data-page]");
            if (!button || button.disabled) return;
            state.page = Number(button.dataset.page);
            render();
        });

        $("#clearFilters").addEventListener("click", clearFilters);
    }

    /* =====================================================
       9. DELETE (with confirmation and Undo)
       ===================================================== */

    const dialog = $("#deleteDialog");
    let pendingId = null;
    let undoTimer = 0;

    function askDelete(id) {
        const item = state.all.find((entry) => entry.id === id);
        if (!item) return;
        pendingId = id;
        $("#deleteName").textContent = item.name;
        dialog.showModal();
        $("#deleteCancel").focus();
    }

    function showUndo(item) {
        const toast = $("#toast");
        const undo = el("button", "toast-action", "Undo");
        undo.type = "button";
        undo.addEventListener("click", () => {
            state.deleted.delete(item.id);
            saveDeleted();
            hideToast();
            render();
        });

        toast.replaceChildren(el("span", "", `Deleted ${item.name}`), undo);
        toast.className = "toast show has-action";

        clearTimeout(undoTimer);
        undoTimer = setTimeout(hideToast, UNDO_SECONDS * 1000);
    }

    function hideToast() {
        clearTimeout(undoTimer);
        $("#toast").className = "toast";
    }

    function confirmDelete() {
        const item = state.all.find((entry) => entry.id === pendingId);
        dialog.close();
        if (!item) return;

        // TODO (backend): delete it on your server first, for example:
        //   await fetch(`/api/analyses/${item.id}`, { method: "DELETE" });
        state.deleted.add(item.id);
        saveDeleted();
        pendingId = null;

        render();
        showUndo(item);
    }

    function setupDelete() {
        // One listener for every trash button
        body.addEventListener("click", (event) => {
            const button = event.target.closest("[data-delete]");
            if (button) askDelete(button.dataset.delete);
        });

        $("#deleteCancel").addEventListener("click", () => dialog.close());
        $("#deleteConfirm").addEventListener("click", confirmDelete);
        dialog.addEventListener("close", () => { pendingId = null; });
    }

    /* =====================================================
       10. EXPORT (CSV of the current list)
       ===================================================== */

    // Quotes a value for CSV, and defuses spreadsheet formulas ("=...", "+...")
    function csvCell(value) {
        let text = String(value ?? "");
        if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }

    function exportCsv() {
        // TODO (backend): or ask your server for the file: /api/analyses/export
        const list = getVisible();
        if (!list.length) {
            notify("Nothing to export.");
            return;
        }

        const rows = [["File", "Type", "Result", "AI confidence (%)", "Date", "Status", "Size"]];
        list.forEach((item) => {
            rows.push([
                item.name,
                (KINDS[item.kind] || KINDS.text).label,
                toneOf(item) === "none" ? "" : item.verdict,
                scoreOf(item) >= 0 ? item.score : "",
                item.date,
                item.status,
                sizeText(item)
            ]);
        });

        const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n"); // BOM keeps accents right in Excel
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));

        const link = document.createElement("a");
        link.href = url;
        link.download = `verisight-history-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        notify(`Exported ${list.length.toLocaleString()} ${list.length === 1 ? "analysis" : "analyses"}.`);
    }

    /* =====================================================
       11. START
       ===================================================== */

    document.addEventListener("DOMContentLoaded", () => {
        setupControls();
        setupDelete();
        $("#exportBtn").addEventListener("click", exportCsv);

        // Other pages can link here with ?q=search words and/or ?type=image|video|audio|text
        const params = new URLSearchParams(window.location.search);
        const type = params.get("type");
        if (Object.hasOwn(KINDS, type)) {
            state.type = type;
            $("#typeFilter").value = type;
        }

        const query = (params.get("q") || "").slice(0, 100);
        if (query) {
            state.query = query;
            filterSearch.value = query;
            topSearch.value = query;
        }

        render();
    });
})();
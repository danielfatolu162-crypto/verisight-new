/* =========================================================
   VeriSight AI : settings.js
   Settings page: section menu + search, profile (with photo),
   security dialogs, theme, notifications, plan summary,
   language and region, data tools, and App Information.
   (User, theme, sidebar and menus live in app-shell.js)

   BACKEND LATER: look for "TODO (backend)". Today everything
   is saved in this browser. Later each save goes to your API.
   ========================================================= */

(() => {
    "use strict";

    const V = window.VeriSight;
    const {
        $, el, showToast, getUser, getPlan, monthlyUsage, FREE_MONTHLY_LIMIT,
        getSettings, saveSettings, formatDate, renderUser, renderAvatar, getThemePref, setThemePref,
        prefersReducedMotion
    } = V;

    const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    /* =====================================================
       1. SETTINGS (keys, pages, limits)
       ===================================================== */

    const APP_VERSION = "1.0.0";

    const USER_KEY = "verisight_user";
    const SUB_KEY = "verisight_subscription";
    const LOCAL_HISTORY_KEY = "verisight_history_local";
    const DELETED_KEY = "verisight_history_deleted";
    const SESSION_START_KEY = "verisight_session_start";

    const SIGNIN_PAGE = "../auth/signin.html";
    const SIGNUP_PAGE = "../auth/signup.html";

    const DEMO_HISTORY_COUNT = 125; // the demo list on the History page (ids demo-001 to demo-125)

    const ZONES = [
        "Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Africa/Cairo",
        "Europe/London", "Europe/Paris", "America/New_York", "America/Chicago", "America/Los_Angeles",
        "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Australia/Sydney"
    ];

    /* =====================================================
       2. STORAGE HELPERS
       ===================================================== */

    function readJson(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value && typeof value === "object" ? value : null;
        } catch (error) {
            return null;
        }
    }

    function readList(key) {
        const value = readJson(key);
        return Array.isArray(value) ? value : [];
    }

    function writeJson(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            return false; // storage full or blocked
        }
    }

    /* =====================================================
       3. SECTION MENU, SCROLL SPY AND SEARCH
       ===================================================== */

    const menuItems = $$(".menu-item");
    const sections = $$(".settings-card");
    let spyLockedUntil = 0; // ignore scroll spy while a click is scrolling

    function setActive(id) {
        menuItems.forEach((item) => item.classList.toggle("active", item.dataset.section === id));

        // On phones the menu is a row of chips: keep the active one in view
        const menu = $("#settingsMenu");
        const active = menuItems.find((item) => item.dataset.section === id);
        if (active && menu.scrollWidth > menu.clientWidth) {
            menu.scrollTo({ left: Math.max(0, active.offsetLeft - 16), behavior: prefersReducedMotion ? "auto" : "smooth" });
        }
    }

    function goTo(id) {
        const target = document.getElementById(id);
        if (!target || target.hidden) return;

        spyLockedUntil = Date.now() + 800;
        target.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
        setActive(id);
        try {
            history.replaceState(null, "", `#${id}`);
        } catch (error) { /* ignore (for example when opened from a file) */ }
    }

    function setupMenu() {
        menuItems.forEach((item) =>
            item.addEventListener("click", (event) => {
                event.preventDefault();
                goTo(item.dataset.section);
            })
        );

        // Highlight the section you are reading
        const observer = new IntersectionObserver((entries) => {
            if (Date.now() < spyLockedUntil) return;
            entries.forEach((entry) => {
                if (entry.isIntersecting) setActive(entry.target.id);
            });
        }, { rootMargin: "-25% 0px -65% 0px" });
        sections.forEach((section) => observer.observe(section));

        // At the very bottom, the last visible section is the active one
        window.addEventListener("scroll", () => {
            if (Date.now() < spyLockedUntil) return;
            const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
            if (!atBottom) return;
            const visible = sections.filter((section) => !section.hidden);
            if (visible.length) setActive(visible[visible.length - 1].id);
        }, { passive: true });

        const fromLink = (window.location.hash || "").slice(1);
        setActive(sections.some((section) => section.id === fromLink) ? fromLink : "profile");
    }

    function setupSearch() {
        const input = $("#searchInput");

        input.addEventListener("input", () => {
            const term = input.value.trim().toLowerCase();
            let shown = 0;

            sections.forEach((section) => {
                const haystack = `${section.dataset.title} ${section.dataset.keywords}`.toLowerCase();
                const match = !term || haystack.includes(term);
                section.hidden = !match;
                menuItems.find((item) => item.dataset.section === section.id).hidden = !match;
                if (match) shown++;
            });

            $("#noSettings").hidden = shown > 0;
        });

        // Enter jumps to the first match
        input.addEventListener("keydown", (event) => {
            if (event.key !== "Enter") return;
            const first = sections.find((section) => !section.hidden);
            if (first) goTo(first.id);
        });
    }

    /* =====================================================
       4. PROFILE
       ===================================================== */

    const profileForm = $("#profileForm");
    const fields = {
        fullName: $("#fullName"),
        username: $("#username"),
        email: $("#email"),
        phone: $("#phone"),
        country: $("#country")
    };

    let saved = readProfile();
    let pendingAvatar;   // undefined = unchanged, "" = removed, text = new picture (data URL)

    function readProfile() {
        const user = getUser();
        return {
            fullName: user.fullName || "",
            username: user.username || "",
            email: user.email || "",
            phone: user.phone || "",
            country: user.country || "",
            avatarUrl: user.avatarUrl || ""
        };
    }

    function currentAvatarUrl() {
        return pendingAvatar !== undefined ? pendingAvatar : saved.avatarUrl;
    }

    function showAvatar() {
        const name = fields.fullName.value.trim() || saved.fullName;
        renderAvatar($("#profileAvatar"), { fullName: name, avatarUrl: currentAvatarUrl() });
        $("#removeAvatar").hidden = !currentAvatarUrl();
    }

    function fillForm() {
        Object.keys(fields).forEach((key) => { fields[key].value = saved[key] || ""; });
        pendingAvatar = undefined;
        clearErrors();
        showAvatar();
        updateDirty();
    }

    function isDirty() {
        return pendingAvatar !== undefined ||
            Object.keys(fields).some((key) => fields[key].value.trim() !== String(saved[key] || ""));
    }

    function updateDirty() {
        const dirty = isDirty();
        $("#saveProfile").disabled = !dirty;
        $("#dirtyNote").hidden = !dirty;
    }

    function setFieldError(id, message) {
        const note = $(`.field-error[data-for="${id}"]`);
        const input = document.getElementById(id);
        if (note) note.textContent = message || "";
        if (input) {
            input.classList.toggle("has-error", Boolean(message));
            input.setAttribute("aria-invalid", message ? "true" : "false");
        }
    }

    function clearErrors() {
        Object.keys(fields).forEach((key) => setFieldError(key, ""));
    }

    function validateProfile() {
        const values = {};
        Object.keys(fields).forEach((key) => { values[key] = fields[key].value.trim(); });
        clearErrors();

        const problems = {};

        if (values.fullName.length < 2) problems.fullName = "Enter your full name.";

        if (values.username && !/^[A-Za-z0-9_.]{3,20}$/.test(values.username)) {
            problems.username = "Use 3 to 20 letters, numbers, dots or underscores.";
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) {
            problems.email = "Enter a valid email address, like you@example.com.";
        }

        if (values.phone) {
            const digits = values.phone.replace(/\D/g, "");
            if (!/^[+\d][\d\s().-]*$/.test(values.phone) || digits.length < 7 || digits.length > 15) {
                problems.phone = "Enter a valid phone number, like +234 800 000 0000.";
            }
        }

        Object.entries(problems).forEach(([id, message]) => setFieldError(id, message));
        const firstBad = Object.keys(fields).find((key) => problems[key]);
        if (firstBad) fields[firstBad].focus();

        return { ok: !firstBad, values };
    }

    // Square, 256 px, so the saved picture stays small
    function processAvatar(file) {
        if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
            showToast("Use a PNG, JPG or WEBP picture.");
            return;
        }
        if (file.size > 8 * 1024 * 1024) {
            showToast("That picture is too large. The limit is 8 MB.");
            return;
        }

        const url = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            const size = 256;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;

            const side = Math.min(image.width, image.height);
            canvas.getContext("2d").drawImage(
                image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size
            );

            pendingAvatar = canvas.toDataURL("image/jpeg", 0.85);
            URL.revokeObjectURL(url);
            showAvatar();
            updateDirty();
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            showToast("That picture couldn't be read. Try another one.");
        };
        image.src = url;
    }

    function setupProfile() {
        fillForm();

        Object.values(fields).forEach((field) => {
            field.addEventListener("input", () => {
                if (field.classList.contains("has-error")) setFieldError(field.id, "");
                if (field === fields.fullName) showAvatar(); // the letter follows the name
                updateDirty();
            });
            field.addEventListener("change", updateDirty);
        });

        $("#cameraBtn").addEventListener("click", () => $("#profileImage").click());
        $("#profileImage").addEventListener("change", (event) => {
            const file = event.target.files[0];
            if (file) processAvatar(file);
            event.target.value = ""; // lets you pick the same file again
        });
        $("#removeAvatar").addEventListener("click", () => {
            pendingAvatar = "";
            showAvatar();
            updateDirty();
        });

        $("#cancelProfile").addEventListener("click", fillForm);

        profileForm.addEventListener("submit", (event) => {
            event.preventDefault();

            const { ok, values } = validateProfile();
            if (!ok) return;

            // TODO (backend): send this to your API (PATCH /api/me). Upload the picture
            // to file storage and save its link instead of the picture itself.
            const stored = readJson(USER_KEY) || {};
            const next = { ...stored, ...values };
            if (pendingAvatar !== undefined) next.avatarUrl = pendingAvatar;

            if (!writeJson(USER_KEY, next)) {
                showToast("We couldn't save. Your browser storage is full or blocked.");
                return;
            }

            saved = readProfile();
            pendingAvatar = undefined;
            renderUser(); // updates the name and picture in the top bar
            showAvatar();
            updateDirty();
            showToast("Profile updated.");
        });

        // Warn before leaving with changes that aren't saved
        window.addEventListener("beforeunload", (event) => {
            if (isDirty()) {
                event.preventDefault();
                event.returnValue = "";
            }
        });
    }

    /* =====================================================
       5. SECURITY (password, sessions, logout everywhere)
       ===================================================== */

    // Opens a "Are you sure?" pop-up and answers true or false
    function confirmAction({ title, text, label, icon = "fa-solid fa-triangle-exclamation", info = false }) {
        const dialog = $("#confirmDialog");
        $("#confirmTitle").textContent = title;
        $("#confirmText").textContent = text;
        $("#confirmYes").textContent = label;
        $("#confirmIcon").className = `warn-icon${info ? " is-info" : ""}`;
        $("#confirmIcon").replaceChildren(el("i", icon));

        return new Promise((resolve) => {
            dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), { once: true });
            dialog.returnValue = "no";
            dialog.showModal();
            $("#confirmNo").focus();
        });
    }

    function strengthOf(value) {
        let score = 0;
        if (value.length >= 8) score++;
        if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
        if (/\d/.test(value)) score++;
        if (/[^A-Za-z0-9]/.test(value)) score++;
        return score;
    }

    function setupPasswordDialog() {
        const dialog = $("#passwordDialog");
        const form = $("#passwordForm");
        const inputs = { pwCurrent: $("#pwCurrent"), pwNew: $("#pwNew"), pwConfirm: $("#pwConfirm") };
        const labels = ["Weak password", "Weak password", "Fair password", "Good password", "Strong password"];

        function reset() {
            form.reset();
            Object.keys(inputs).forEach((id) => setFieldError(id, ""));
            $("#pwStrength").dataset.level = "0";
            $("#pwStrengthText").textContent = "";
            $$(".pw-toggle", form).forEach((toggle) => {
                toggle.parentElement.querySelector("input").type = "password";
                toggle.firstElementChild.className = "fa-regular fa-eye";
            });
        }

        $("#changePasswordBtn").addEventListener("click", () => {
            reset();
            dialog.showModal();
            inputs.pwCurrent.focus();
        });
        $("#pwClose").addEventListener("click", () => dialog.close());
        $("#pwCancel").addEventListener("click", () => dialog.close());
        dialog.addEventListener("close", reset);

        // Show / hide password
        $$(".pw-toggle", form).forEach((toggle) =>
            toggle.addEventListener("click", () => {
                const input = toggle.parentElement.querySelector("input");
                const show = input.type === "password";
                input.type = show ? "text" : "password";
                toggle.firstElementChild.className = show ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
                toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
            })
        );

        inputs.pwNew.addEventListener("input", () => {
            const score = inputs.pwNew.value ? strengthOf(inputs.pwNew.value) : 0;
            $("#pwStrength").dataset.level = String(score);
            $("#pwStrengthText").textContent = inputs.pwNew.value ? labels[score] : "";
        });

        Object.values(inputs).forEach((input) =>
            input.addEventListener("input", () => setFieldError(input.id, ""))
        );

        form.addEventListener("submit", async (event) => {
            event.preventDefault();

            const current = inputs.pwCurrent.value;
            const next = inputs.pwNew.value;
            const confirm = inputs.pwConfirm.value;
            const problems = {};

            if (!current) problems.pwCurrent = "Enter your current password.";
            if (next.length < 8) problems.pwNew = "Use at least 8 characters.";
            else if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) problems.pwNew = "Include at least one letter and one number.";
            else if (next === current) problems.pwNew = "Choose a password you haven't used here before.";
            if (confirm !== next || !confirm) problems.pwConfirm = "Passwords don't match.";

            Object.keys(inputs).forEach((id) => setFieldError(id, problems[id] || ""));
            const firstBad = Object.keys(inputs).find((id) => problems[id]);
            if (firstBad) {
                inputs[firstBad].focus();
                return;
            }

            const button = $("#pwSave");
            button.disabled = true;
            button.classList.add("is-loading");

            // TODO (backend): POST /api/auth/change-password with { current, next }.
            // Your server checks the current password. Never keep passwords in the browser.
            await sleep(1200);

            button.disabled = false;
            button.classList.remove("is-loading");
            dialog.close();
            showToast("Password changed.");
        });
    }

    function describeDevice() {
        const ua = navigator.userAgent;
        const browser =
            /Edg\//.test(ua) ? "Edge" :
            /OPR\//.test(ua) ? "Opera" :
            /Firefox\//.test(ua) ? "Firefox" :
            /Chrome\//.test(ua) ? "Chrome" :
            /Safari\//.test(ua) ? "Safari" : "Browser";
        const system =
            /Windows/.test(ua) ? "Windows" :
            /Android/.test(ua) ? "Android" :
            /iPhone|iPad|iPod/.test(ua) ? "iOS" :
            /Mac OS X/.test(ua) ? "macOS" :
            /Linux/.test(ua) ? "Linux" : "this device";
        const phone = /Android|iPhone|iPad|iPod/.test(ua);
        return { text: `${browser} on ${system}`, icon: phone ? "fa-solid fa-mobile-screen" : "fa-solid fa-laptop" };
    }

    function setupSessions() {
        const dialog = $("#sessionsDialog");

        $("#viewSessionsBtn").addEventListener("click", () => {
            // TODO (backend): load the real list from your API (GET /api/auth/sessions)
            let started = Number(sessionStorage.getItem(SESSION_START_KEY));
            if (!started) {
                started = Date.now();
                try {
                    sessionStorage.setItem(SESSION_START_KEY, String(started));
                } catch (error) { /* ignore */ }
            }

            const device = describeDevice();
            const when = new Date(started);
            const time = when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

            const item = el("li");
            const icon = el("span", "row-icon");
            icon.appendChild(el("i", device.icon));
            const text = el("div", "row-text");
            text.append(el("h3", "", device.text), el("p", "", `Active since ${formatDate(when)}, ${time}`));
            item.append(icon, text, el("span", "this-device", "This device"));

            $("#sessionList").replaceChildren(item);
            dialog.showModal();
        });

        $("#sessClose").addEventListener("click", () => dialog.close());
        $("#sessDone").addEventListener("click", () => dialog.close());
        dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    }

    function signOutHere() {
        try {
            localStorage.removeItem(USER_KEY);
            sessionStorage.clear();
        } catch (error) { /* ignore */ }
        window.location.href = SIGNIN_PAGE;
    }

    function setupLogoutAll() {
        $("#logoutAllBtn").addEventListener("click", async () => {
            const yes = await confirmAction({
                title: "Logout from all devices?",
                text: "You'll be signed out here and on every other device. You can sign back in at any time.",
                label: "Logout all",
                icon: "fa-solid fa-arrow-right-from-bracket"
            });
            // TODO (backend): ask your server to end every session for this account first
            if (yes) signOutHere();
        });
    }

    /* =====================================================
       6. APPEARANCE (dark, light, system)
       ===================================================== */

    function renderTheme() {
        const pref = getThemePref();
        $$(".theme-option").forEach((button) =>
            button.setAttribute("aria-pressed", String(button.dataset.choice === pref))
        );
    }

    function setupAppearance() {
        renderTheme();

        $$(".theme-option").forEach((button) =>
            button.addEventListener("click", () => {
                setThemePref(button.dataset.choice);
                renderTheme();
                const names = { dark: "Dark", light: "Light", system: "System" };
                showToast(`Theme set to ${names[button.dataset.choice]}.`);
            })
        );

        // The sun / moon button in the top bar changes the theme too
        new MutationObserver(renderTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    /* =====================================================
       7. NOTIFICATIONS
       ===================================================== */

    function setupNotifications() {
        const current = getSettings().notifications;

        $$("[data-notify]").forEach((input) => {
            input.checked = Boolean(current[input.dataset.notify]);

            input.addEventListener("change", () => {
                // TODO (backend): save these on your server so emails really follow them
                const next = { ...getSettings().notifications, [input.dataset.notify]: input.checked };
                saveSettings({ notifications: next });
                showToast("Preference saved.");
            });
        });
    }

    /* =====================================================
       8. SUBSCRIPTION SUMMARY
       ===================================================== */

    function premiumTag() {
        return el("span", "premium-tag", "Premium");
    }

    function renderSubscription() {
        const premium = getPlan() === "premium";
        const limit = FREE_MONTHLY_LIMIT;

        $("#planBadge").textContent = premium ? "Premium Plan" : "Free Plan";
        $("#planBadge").classList.toggle("premium", premium);

        const track = $("#usageTrack");
        track.hidden = premium;

        if (premium) {
            const sub = readJson(SUB_KEY);
            $("#scanUsage").textContent = !sub ? "Active"
                : sub.canceled ? `Ends ${formatDate(sub.renewsAt)}`
                : `Renews ${formatDate(sub.renewsAt)}`;

            $("#featImage").textContent = "Higher limit";
            $("#featAudio").textContent = "Higher limit";
            $("#featVideo").textContent = "Unlimited";
            $("#featDoc").textContent = "Unlimited";
            $("#planLinkText").textContent = "Manage subscription";
            return;
        }

        const used = Math.min(monthlyUsage(), limit);
        const percent = Math.round((used / limit) * 100);

        $("#scanUsage").textContent = `${used} / ${limit} scans`;
        track.setAttribute("aria-valuenow", String(used));
        track.classList.toggle("warn", percent >= 80 && percent < 100);
        track.classList.toggle("full", percent >= 100);
        setTimeout(() => { $("#usageFill").style.width = `${percent}%`; }, 80);

        $("#featImage").textContent = `${limit} / month`;
        $("#featAudio").textContent = `${limit} / month`;
        $("#featVideo").replaceChildren(premiumTag());
        $("#featDoc").replaceChildren(premiumTag());
        $("#planLinkText").textContent = "Upgrade to Premium";
    }

    /* =====================================================
       9. LANGUAGE AND REGION
       ===================================================== */

    function deviceZone() {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lagos";
        } catch (error) {
            return "Africa/Lagos";
        }
    }

    function zoneLabel(zone) {
        const city = zone.split("/").pop().replace(/_/g, " ");
        let offset = "UTC";
        try {
            const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
                .formatToParts(new Date()).find((p) => p.type === "timeZoneName");
            if (part) offset = part.value.replace("GMT", "UTC");
        } catch (error) { /* keep UTC */ }
        return `(${offset}) ${city}`;
    }

    function setupRegion() {
        const settings = getSettings();
        const select = $("#timezone");

        // This device's zone first, if it isn't in the list
        const zones = ZONES.includes(deviceZone()) ? ZONES : [deviceZone(), ...ZONES];
        select.replaceChildren(...zones.map((zone) => {
            const option = el("option", "", zoneLabel(zone));
            option.value = zone;
            return option;
        }));

        select.value = zones.includes(settings.timezone) ? settings.timezone : deviceZone();
        $("#languageSelect").value = settings.language;
        $("#dateFormat").value = settings.dateFormat;

        function previews() {
            const now = new Date();
            const current = getSettings();
            $("#datePreview").textContent = formatDate(now);
            try {
                $("#timePreview").textContent = now.toLocaleTimeString(current.language === "en-gb" ? "en-GB" : "en-US", {
                    timeZone: select.value, hour: "numeric", minute: "2-digit"
                });
            } catch (error) {
                $("#timePreview").textContent = "\u2014";
            }
        }
        previews();
        setInterval(previews, 30 * 1000);

        // TODO (backend): save these on the account so they follow the person to other devices
        [
            [$("#languageSelect"), "language"],
            [$("#timezone"), "timezone"],
            [$("#dateFormat"), "dateFormat"]
        ].forEach(([input, key]) =>
            input.addEventListener("change", () => {
                saveSettings({ [key]: input.value });
                previews();
                showToast("Preferences saved.");
            })
        );
    }

    /* =====================================================
       10. DATA AND PRIVACY
       ===================================================== */

    function downloadData() {
        // TODO (backend): your server builds this file from the real account
        const profile = readProfile();
        delete profile.avatarUrl; // the picture itself is left out to keep the file small

        const data = {
            exportedAt: new Date().toISOString(),
            note: "Demo export. This only contains data saved in this browser.",
            plan: getPlan(),
            profile,
            settings: getSettings(),
            subscription: readJson(SUB_KEY),
            analyses: readList(LOCAL_HISTORY_KEY)
        };

        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `verisight-my-data-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showToast("Your data is downloading.");
    }

    // The History page hides anything whose id is in the "deleted" list.
    // Your monthly scan count is NOT reset by this, so the free limit can't be dodged.
    function clearHistory() {
        // TODO (backend): delete the analyses on your server
        const ids = new Set(readList(DELETED_KEY));
        readList(LOCAL_HISTORY_KEY).forEach((item) => ids.add(item.id));
        for (let n = 1; n <= DEMO_HISTORY_COUNT; n++) ids.add(`demo-${String(n).padStart(3, "0")}`);

        if (writeJson(DELETED_KEY, [...ids])) showToast("Scan history cleared.");
        else showToast("We couldn't clear it. Your browser storage is blocked.");
    }

    function deleteAccount() {
        // TODO (backend): delete the account on your server first
        try {
            Object.keys(localStorage)
                .filter((key) => key.startsWith("verisight_"))
                .forEach((key) => localStorage.removeItem(key));
            sessionStorage.clear();
        } catch (error) { /* ignore */ }
        window.location.href = SIGNUP_PAGE;
    }

    function setupPrivacy() {
        $("#downloadDataBtn").addEventListener("click", downloadData);

        $("#clearHistoryBtn").addEventListener("click", async () => {
            const yes = await confirmAction({
                title: "Clear scan history?",
                text: "Every analysis will be removed from your History page. Your monthly scan count stays the same.",
                label: "Clear history",
                icon: "fa-regular fa-trash-can"
            });
            if (yes) clearHistory();
        });

        // Delete account: the person must type DELETE
        const dialog = $("#deleteDialog");
        const input = $("#deleteConfirmInput");

        $("#deleteAccountBtn").addEventListener("click", () => {
            input.value = "";
            $("#deleteYes").disabled = true;
            dialog.showModal();
            input.focus();
        });
        input.addEventListener("input", () => {
            $("#deleteYes").disabled = input.value.trim() !== "DELETE";
        });
        $("#deleteNo").addEventListener("click", () => dialog.close());
        $("#deleteYes").addEventListener("click", () => {
            if (input.value.trim() === "DELETE") deleteAccount();
        });
    }

    /* =====================================================
       11. START
       ===================================================== */

    document.addEventListener("DOMContentLoaded", () => {
        $("#confirmNo").addEventListener("click", () => $("#confirmDialog").close("no"));
        $("#confirmYes").addEventListener("click", () => $("#confirmDialog").close("yes"));

        setupMenu();
        setupSearch();
        setupProfile();
        setupPasswordDialog();
        setupSessions();
        setupLogoutAll();
        setupAppearance();
        setupNotifications();
        renderSubscription();
        setupRegion();
        setupPrivacy();

        $("#appVersion").textContent = `Version ${APP_VERSION}`;
        $("#footYear").textContent = String(new Date().getFullYear());
    });
})();
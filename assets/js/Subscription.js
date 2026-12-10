/* =========================================================
   VeriSight AI : subscription.js
   Subscription page: currency + billing toggles, live prices,
   Free plan usage, FAQ, demo checkout, cancel and resume.
   (User, theme, sidebar and menus live in app-shell.js)

   BACKEND LATER: look for "TODO (backend)". Payments must be
   confirmed by your server. A browser can never be trusted to
   say "this person paid".
   ========================================================= */

(() => {
    "use strict";

    const { $, el, showToast, applyPlanUI, getPlan, monthlyUsage, nextResetDate, FREE_MONTHLY_LIMIT } = window.VeriSight;

    /* =====================================================
       1. SETTINGS  (change prices and payment methods here)
       ===================================================== */

    const USER_KEY = "verisight_user";
    const SUB_KEY = "verisight_subscription";
    const PREFS_KEY = "verisight_billing_prefs";

    const PRICING = {
        yearlyDiscount: 0.17, // "Save 17%"
        currencies: {
            NGN: { monthly: 9999, decimals: 0, other: "USD" },
            USD: { monthly: 9.99, decimals: 2, other: "NGN" }
        },
        methods: {
            NGN: [
                { id: "card",     label: "Debit / Credit card", hint: "Pay with any bank card",    icon: "fa-regular fa-credit-card" },
                { id: "transfer", label: "Bank transfer",       hint: "Pay from your bank app",    icon: "fa-solid fa-building-columns" },
                { id: "ussd",     label: "USSD",                hint: "Dial a code on your phone", icon: "fa-solid fa-mobile-screen" }
            ],
            USD: [
                { id: "card", label: "Debit / Credit card", hint: "Pay with any bank card", icon: "fa-regular fa-credit-card" }
            ]
        }
    };

    const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    /* =====================================================
       2. PRICES
       ===================================================== */

    // Price for a currency and billing period
    function amount(currency, billing) {
        const monthly = PRICING.currencies[currency].monthly;
        if (billing === "monthly") return monthly;

        const yearly = monthly * 12 * (1 - PRICING.yearlyDiscount);
        return currency === "NGN" ? Math.round(yearly) : Math.round(yearly * 100) / 100;
    }

    function perMonth(currency, billing) {
        const value = amount(currency, billing) / (billing === "yearly" ? 12 : 1);
        return currency === "NGN" ? Math.round(value) : Math.round(value * 100) / 100;
    }

    function money(currency, value) {
        const digits = value === 0 ? 0 : PRICING.currencies[currency].decimals;
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            currencyDisplay: "narrowSymbol",
            minimumFractionDigits: digits,
            maximumFractionDigits: digits
        }).format(value);
    }

    const periodWord = (billing) => (billing === "yearly" ? "year" : "month");

    function dateText(value) {
        const date = value instanceof Date ? value : new Date(value);
        return Number.isNaN(date.getTime())
            ? "\u2014"
            : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    // Adds months without skipping (Jan 31 + 1 month = Feb 28, not Mar 3)
    function addMonths(date, count) {
        const result = new Date(date);
        const day = result.getDate();
        result.setDate(1);
        result.setMonth(result.getMonth() + count);
        const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
        result.setDate(Math.min(day, lastDay));
        return result;
    }

    /* =====================================================
       3. STORAGE
       ===================================================== */

    function readJson(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value && typeof value === "object" ? value : null;
        } catch (error) {
            return null;
        }
    }

    function writeJson(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) { /* storage blocked: it lasts until you leave the page */ }
    }

    // TODO (backend): the plan comes from your server, not from the browser
    function savePlan(plan) {
        const saved = readJson(USER_KEY) || {};
        saved.plan = plan;
        writeJson(USER_KEY, saved);
    }

    function clearSubscription() {
        try {
            localStorage.removeItem(SUB_KEY);
        } catch (error) { /* ignore */ }
    }

    /* =====================================================
       4. STATE
       ===================================================== */

    const state = {
        currency: "NGN",
        billing: "monthly",
        plan: "free",
        sub: null
    };

    function loadState() {
        // Remembered choices, then the link (?currency=usd&billing=yearly) wins
        const prefs = readJson(PREFS_KEY) || {};
        const params = new URLSearchParams(window.location.search);

        const currency = String(params.get("currency") || prefs.currency || "").toUpperCase();
        if (Object.hasOwn(PRICING.currencies, currency)) state.currency = currency;

        const billing = String(params.get("billing") || prefs.billing || "").toLowerCase();
        if (billing === "monthly" || billing === "yearly") state.billing = billing;

        state.sub = readJson(SUB_KEY);

        // A cancelled subscription ends when its period is over
        if (state.sub && state.sub.canceled && Date.parse(state.sub.renewsAt) < Date.now()) {
            savePlan("Free");
            clearSubscription();
            state.sub = null;
            applyPlanUI(); // the shell already drew "Premium", so redraw it
        }

        state.plan = getPlan();
    }

    /* =====================================================
       5. DRAWING THE PAGE
       ===================================================== */

    function renderToggles() {
        $$("#currencyToggle button").forEach((button) =>
            button.setAttribute("aria-pressed", String(button.dataset.currency === state.currency))
        );
        $$("#billingToggle button").forEach((button) =>
            button.setAttribute("aria-pressed", String(button.dataset.billing === state.billing))
        );
        $("#saveChip").classList.toggle("is-on", state.billing === "yearly");
        $("#saveChip").textContent = `Save ${Math.round(PRICING.yearlyDiscount * 100)}%`;
    }

    function renderPrices() {
        const { currency, billing } = state;
        const other = PRICING.currencies[currency].other;
        const period = periodWord(billing);

        // Free
        $("#freePrice").textContent = money(currency, 0);
        $("#freePeriod").textContent = `/${period}`;
        $("#freeAlt").textContent = `${money(other, 0)} / ${period}`;

        // Premium
        const price = amount(currency, billing);
        $("#premiumPrice").textContent = money(currency, price);
        $("#premiumPeriod").textContent = `/${period}`;
        $("#premiumAlt").textContent = `${money(other, amount(other, billing))} / ${period}`;

        const saved = amount(currency, "monthly") * 12 - amount(currency, "yearly");
        $("#premiumNote").textContent = billing === "yearly"
            ? `Billed yearly \u2022 about ${money(currency, perMonth(currency, "yearly"))} / month \u2022 you save ${money(currency, saved)}`
            : "Billed monthly. Cancel anytime.";
    }

    function renderUsage() {
        const limit = FREE_MONTHLY_LIMIT;
        const used = Math.min(monthlyUsage(), limit);
        const percent = Math.round((used / limit) * 100);

        $("#usageText").textContent = `${used} / ${limit}`;

        const bar = $("#usageBar");
        bar.setAttribute("aria-valuenow", String(used));
        bar.classList.toggle("warn", percent >= 80 && percent < 100);
        bar.classList.toggle("full", percent >= 100);

        const note = $("#usageNote");
        const full = used >= limit;
        note.classList.toggle("is-full", full);
        note.textContent = full
            ? `You've used all ${limit} analyses this month. Your limit resets on ${dateText(nextResetDate())}.`
            : `Image & Audio analyses (${limit} total per month)`;

        // Small delay so the bar grows from empty
        setTimeout(() => { $("#usageFill").style.width = `${percent}%`; }, 80);
    }

    function renderSubscription() {
        const sub = state.sub;
        const canceled = Boolean(sub && sub.canceled);

        $("#subStatusLabel").textContent = canceled ? "Premium ends on" : "Renews on";
        $("#subStatusDate").textContent = sub ? dateText(sub.renewsAt) : "Active";
        $("#subStatusBilling").textContent = sub
            ? `${sub.billing === "yearly" ? "Yearly" : "Monthly"} \u2022 ${money(sub.currency, sub.amount)}`
            : "\u2014";

        $("#cancelSubBtn").hidden = canceled;
        $("#resumeSubBtn").hidden = !canceled;
    }

    function render() {
        document.body.dataset.plan = state.plan;
        renderToggles();
        renderPrices();
        renderSubscription();
        if (state.plan === "free") renderUsage();
    }

    function setPrefs(changes) {
        Object.assign(state, changes);
        writeJson(PREFS_KEY, { currency: state.currency, billing: state.billing });
        renderToggles();
        renderPrices();
    }

    function setupToggles() {
        $$("#currencyToggle button").forEach((button) =>
            button.addEventListener("click", () => setPrefs({ currency: button.dataset.currency }))
        );
        $$("#billingToggle button").forEach((button) =>
            button.addEventListener("click", () => setPrefs({ billing: button.dataset.billing }))
        );
    }

    // FAQ: opening one closes the others
    function setupFaq() {
        const items = $$("#faq details");
        items.forEach((item) =>
            item.addEventListener("toggle", () => {
                if (item.open) items.forEach((other) => { if (other !== item) other.open = false; });
            })
        );
    }

    /* =====================================================
       6. CHECKOUT (demo)
       ===================================================== */

    const checkout = $("#checkoutDialog");
    let payRun = 0; // changes when the pop-up closes, so a payment in progress is dropped

    function renderMethods() {
        const list = PRICING.methods[state.currency];

        $("#methodList").replaceChildren(
            ...list.map((method, index) => {
                const label = el("label", `method${index === 0 ? " is-selected" : ""}`);

                const input = el("input");
                input.type = "radio";
                input.name = "method";
                input.value = method.id;
                input.checked = index === 0;

                const icon = el("span", "m-icon");
                icon.appendChild(el("i", method.icon));

                const text = el("span", "m-text");
                text.append(el("b", "", method.label), el("small", "", method.hint));

                const tick = el("span", "m-check");
                tick.appendChild(el("i", "fa-solid fa-circle-check"));

                label.append(input, icon, text, tick);
                return label;
            })
        );
    }

    function fillCheckout() {
        const { currency, billing } = state;
        const price = amount(currency, billing);
        const saved = amount(currency, "monthly") * 12 - amount(currency, "yearly");

        $("#sumBilling").textContent = billing === "yearly" ? "Yearly" : "Monthly";
        $("#sumPrice").textContent = `${money(currency, price)} / ${periodWord(billing)}`;
        $("#sumSaveRow").hidden = billing !== "yearly";
        $("#sumSave").textContent = money(currency, saved);
        $("#sumTotal").textContent = money(currency, price);
        $("#payLabel").textContent = `Pay ${money(currency, price)}`;

        renderMethods();
    }

    function openCheckout() {
        if (state.plan === "premium") {
            showToast("You're already on Premium.");
            return;
        }

        fillCheckout();
        $("#checkoutView").hidden = false;
        $("#checkoutDone").hidden = true;
        $("#agreeTerms").checked = false;
        $("#checkoutError").textContent = "";
        $("#payBtn").classList.remove("is-loading");
        $("#payBtn").disabled = false;

        checkout.showModal();
    }

    function activatePremium() {
        const { currency, billing } = state;
        const start = new Date();

        state.sub = {
            plan: "Premium",
            billing,
            currency,
            amount: amount(currency, billing),
            startedAt: start.toISOString(),
            renewsAt: addMonths(start, billing === "yearly" ? 12 : 1).toISOString(),
            canceled: false
        };
        writeJson(SUB_KEY, state.sub);
        savePlan("Premium");

        state.plan = "premium";
        applyPlanUI(); // updates the name tag in the top bar and hides the sidebar card
        render();
    }

    async function pay() {
        const error = $("#checkoutError");

        if (!$("#agreeTerms").checked) {
            error.textContent = "Accept the Terms and Privacy Policy to continue.";
            return;
        }
        error.textContent = "";

        const run = payRun;
        const button = $("#payBtn");
        button.disabled = true;
        button.classList.add("is-loading");

        // TODO (backend): create a checkout session with your payment provider
        // (Paystack, Flutterwave or Stripe), send the person to it, and let your
        // server switch them to Premium when the provider confirms the payment:
        //   const { url } = await (await fetch("/api/checkout", { method: "POST", body: JSON.stringify({ plan: "premium", billing: state.billing, currency: state.currency }) })).json();
        //   window.location.href = url;
        await sleep(1400);
        if (run !== payRun) return; // the pop-up was closed meanwhile

        activatePremium();

        $("#doneText").textContent = `Video and document detection are now unlocked. Your plan renews on ${dateText(state.sub.renewsAt)}.`;
        $("#checkoutView").hidden = true;
        $("#checkoutDone").hidden = false;
    }

    function setupCheckout() {
        ["#upgradeBtn", "#sideUpgradeBtn", "#bannerUpgradeBtn"].forEach((selector) =>
            $(selector)?.addEventListener("click", openCheckout)
        );

        $("#checkoutClose").addEventListener("click", () => checkout.close());
        $("#doneClose").addEventListener("click", () => checkout.close());
        $("#payBtn").addEventListener("click", pay);

        // Highlight the chosen payment method
        $("#methodList").addEventListener("change", () => {
            $$("#methodList .method").forEach((method) =>
                method.classList.toggle("is-selected", $("input", method).checked)
            );
        });

        $("#agreeTerms").addEventListener("change", () => { $("#checkoutError").textContent = ""; });

        // Click on the dark area outside closes it
        checkout.addEventListener("click", (event) => {
            if (event.target === checkout) checkout.close();
        });
        checkout.addEventListener("close", () => { payRun++; });
    }

    /* =====================================================
       7. CANCEL AND RESUME
       ===================================================== */

    const cancelDialog = $("#cancelDialog");

    function openCancel() {
        $("#cancelText").textContent = state.sub
            ? `You'll keep Premium until ${dateText(state.sub.renewsAt)}. After that you'll move to the Free plan.`
            : "You'll move to the Free plan.";
        cancelDialog.showModal();
        $("#cancelKeep").focus();
    }

    function confirmCancel() {
        cancelDialog.close();

        // TODO (backend): cancel it with your payment provider first
        if (state.sub) {
            state.sub.canceled = true;
            writeJson(SUB_KEY, state.sub);
            showToast(`Subscription cancelled. Premium stays active until ${dateText(state.sub.renewsAt)}.`);
        } else {
            // No saved subscription (for example Premium was switched on by hand): go straight to Free
            savePlan("Free");
            state.plan = "free";
            applyPlanUI();
            showToast("You're back on the Free plan.");
        }
        render();
    }

    function resume() {
        if (!state.sub) return;
        // TODO (backend): resume it with your payment provider
        state.sub.canceled = false;
        writeJson(SUB_KEY, state.sub);
        render();
        showToast("Subscription resumed.");
    }

    function setupCancel() {
        $("#cancelSubBtn").addEventListener("click", openCancel);
        $("#switchFreeBtn").addEventListener("click", openCancel);
        $("#resumeSubBtn").addEventListener("click", resume);

        $("#cancelKeep").addEventListener("click", () => cancelDialog.close());
        $("#cancelConfirm").addEventListener("click", confirmCancel);
        cancelDialog.addEventListener("click", (event) => {
            if (event.target === cancelDialog) cancelDialog.close();
        });
    }

    /* =====================================================
       8. START
       ===================================================== */

    document.addEventListener("DOMContentLoaded", () => {
        loadState();
        setupToggles();
        setupFaq();
        setupCheckout();
        setupCancel();
        render();
    });
})();

/* =====================================
   VERISIGHT AI - SUPPORT JAVASCRIPT
===================================== */

document.addEventListener("DOMContentLoaded", () => {

    // =================================
    // MOBILE SIDEBAR
    // =================================

    const sidebar = document.getElementById("sidebar");
    const menuBtn = document.getElementById("menuBtn");

    menuBtn?.addEventListener("click", () => {
        sidebar.classList.toggle("show");
    });

    document.addEventListener("click", (e) => {
        if (
            window.innerWidth <= 900 &&
            sidebar?.classList.contains("show") &&
            !sidebar.contains(e.target) &&
            !menuBtn?.contains(e.target)
        ) {
            sidebar.classList.remove("show");
        }
    });


    // =================================
    // THEME SWITCHING
    // =================================

    const themeToggle = document.getElementById("themeToggle");

    function applyTheme(theme) {

        document.documentElement.setAttribute("data-theme", theme);

        if (themeToggle) {
            themeToggle.innerHTML = theme === "dark"
                ? '<i class="fa-solid fa-moon"></i>'
                : '<i class="fa-solid fa-sun"></i>';
        }

        localStorage.setItem("verisightTheme", theme);
    }

    const savedTheme = localStorage.getItem("verisightTheme") || "dark";

    applyTheme(savedTheme === "system" ? (
        window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light" : "dark"
    ) : savedTheme);

    themeToggle?.addEventListener("click", () => {

        const currentTheme =
            document.documentElement.getAttribute("data-theme");

        applyTheme(currentTheme === "dark" ? "light" : "dark");

    });


    // =================================
    // USER PROFILE
    // =================================

    const currentUserName = document.getElementById("currentUserName");
    const userInitial = document.getElementById("userInitial");
    const currentUserPlan = document.getElementById("currentUserPlan");

    let user = {};

    try {
        user = JSON.parse(localStorage.getItem("verisightUser")) || {};
    } catch {
        user = {};
    }

    // Supports common user object property names.
    const fullName = user.fullname || user.fullName || user.name;

    if (fullName) {
        currentUserName.textContent = fullName.trim().split(/\s+/)[0];
        userInitial.textContent = fullName.trim().charAt(0).toUpperCase();
    }

    if (user.plan) {
        currentUserPlan.textContent = user.plan + " Plan";
    }


    // =================================
    // FAQ ACCORDION
    // =================================

    const faqItems = document.querySelectorAll(".faq-item");

    faqItems.forEach(item => {

        const question = item.querySelector(".faq-question");

        question.addEventListener("click", () => {

            const isOpen = item.classList.contains("open");

            // Close other questions
            faqItems.forEach(otherItem => {
                otherItem.classList.remove("open");
            });

            // Toggle selected question
            if (!isOpen) {
                item.classList.add("open");
            }

        });

    });


    // =================================
    // FAQ CATEGORY FILTER
    // =================================

    const faqTabs = document.querySelectorAll(".faq-tab");

    faqTabs.forEach(tab => {

        tab.addEventListener("click", () => {

            const category = tab.dataset.category;

            faqTabs.forEach(button => {
                button.classList.remove("active");
            });

            tab.classList.add("active");

            faqItems.forEach(item => {

                const matches =
                    category === "all" ||
                    item.dataset.category === category;

                item.style.display = matches ? "block" : "none";
                item.classList.remove("open");

            });

            updateNoResults();

        });

    });


    // =================================
    // FAQ SEARCH
    // =================================

    const faqSearch = document.getElementById("faqSearch");
    const searchBtn = document.getElementById("searchBtn");
    const noResults = document.getElementById("noResults");

    function updateNoResults() {

        const visibleItems = Array.from(faqItems).filter(item => {
            return item.style.display !== "none";
        });

        noResults.hidden = visibleItems.length > 0;

    }

    function searchFAQs() {

        const searchTerm = faqSearch.value.trim().toLowerCase();

        // Search across all categories
        faqTabs.forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.category === "all"
            );
        });

        faqItems.forEach(item => {

            const question = item.querySelector(".faq-question").textContent;
            const answer = item.querySelector(".faq-answer").textContent;

            const content = (question + " " + answer).toLowerCase();

            const matches = content.includes(searchTerm);

            item.style.display = matches ? "block" : "none";
            item.classList.remove("open");

        });

        updateNoResults();

    }

    faqSearch?.addEventListener("input", searchFAQs);

    searchBtn?.addEventListener("click", searchFAQs);

    faqSearch?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            searchFAQs();
        }
    });


    // =================================
    // CONTACT SUPPORT FORM
    // =================================

    const supportForm = document.getElementById("supportForm");
    const formStatus = document.getElementById("formStatus");

    supportForm?.addEventListener("submit", (e) => {

        e.preventDefault();

        const name = document.getElementById("supportName").value.trim();
        const email = document.getElementById("supportEmail").value.trim();
        const subject = document.getElementById("supportSubject").value;
        const message = document.getElementById("supportMessage").value.trim();

        if (!name || !email || !subject || !message) {
            formStatus.textContent = "Please complete all fields.";
            formStatus.style.color = "#FF7777";
            return;
        }

        // The form is not connected to an email service or backend yet.
        formStatus.textContent =
            "Your message form is ready. Support submission will be enabled after backend integration.";

        formStatus.style.color = "#FFB66B";

    });


    // =================================
    // LOGOUT
    // =================================

    const logoutBtn = document.getElementById("logoutBtn");

    logoutBtn?.addEventListener("click", (e) => {

        e.preventDefault();

        const confirmed = confirm("Are you sure you want to log out?");

        if (confirmed) {
            window.location.href = "../../index.html";
        }

    });


    // =================================
    // SMOOTH SCROLL FOR INTERNAL LINKS
    // =================================

    document.querySelectorAll('a[href^="#"]').forEach(link => {

        link.addEventListener("click", (e) => {

            const target = document.querySelector(link.getAttribute("href"));

            if (target) {
                e.preventDefault();

                target.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            }

        });

    });

});

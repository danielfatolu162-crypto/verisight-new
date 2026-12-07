/* =========================================================
   VeriSight AI : signup.js
   Show/hide password, strength bar, validation,
   loading button, toast messages.
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("signupForm");
    if (!form) return;

    /* ---------- Grab elements ---------- */
    const fullName = document.getElementById("fullName");
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const confirmPassword = document.getElementById("confirmPassword");
    const terms = document.getElementById("terms");
    const submitBtn = form.querySelector(".submit-btn");
    const strengthBar = form.querySelector(".strength");
    const strengthText = form.querySelector(".strength-text");
    const toast = document.getElementById("toast");

    const DEFAULT_HINT = "";

    /* ---------- Helpers ---------- */
    function setError(input, message) {
        const group = input.closest(".input-group");
        group.classList.add("is-invalid");
        group.classList.remove("is-valid");
        group.querySelector(".error-msg").textContent = message;
    }

    function setValid(input) {
        const group = input.closest(".input-group");
        group.classList.remove("is-invalid");
        group.classList.add("is-valid");
        group.querySelector(".error-msg").textContent = "";
    }

    function showToast(message, type = "success") {
        toast.textContent = message;
        toast.className = `toast show ${type}`;
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("show"), 3500);
    }

    /* ---------- Show / hide password ---------- */
    form.querySelectorAll(".toggle-password").forEach((btn) => {
        btn.addEventListener("click", () => {
            const input = btn.parentElement.querySelector("input");
            const icon = btn.querySelector("i");
            const isHidden = input.type === "password";

            input.type = isHidden ? "text" : "password";
            icon.className = isHidden ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
            btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
        });
    });

    /* ---------- Password strength (0 to 4) ---------- */
    function getStrength(value) {
        let score = 0;
        if (value.length >= 8) score++;
        if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
        if (/\d/.test(value)) score++;
        if (/[^A-Za-z0-9]/.test(value)) score++;
        return score;
    }

    const strengthLabels = ["Weak password", "Weak password", "Fair password", "Good password", "Strong password"];

    password.addEventListener("input", () => {
        const score = password.value ? getStrength(password.value) : 0;
        strengthBar.dataset.level = score;
        strengthText.textContent = password.value ? strengthLabels[score] : DEFAULT_HINT;

        if (confirmPassword.value) validateConfirm();
    });

    /* ---------- Validators (return true when OK) ---------- */
    function validateName() {
        if (fullName.value.trim().length < 2) {
            setError(fullName, "Enter your full name.");
            return false;
        }
        setValid(fullName);
        return true;
    }

    function validateEmail() {
        const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
        if (!pattern.test(email.value.trim())) {
            setError(email, "Enter a valid email address, like you@example.com.");
            return false;
        }
        setValid(email);
        return true;
    }

    function validatePassword() {
        const value = password.value;
        if (value.length < 8) {
            setError(password, "Use at least 8 characters.");
            return false;
        }
        if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
            setError(password, "Include at least one letter and one number.");
            return false;
        }
        setValid(password);
        return true;
    }

    function validateConfirm() {
        if (!confirmPassword.value || confirmPassword.value !== password.value) {
            setError(confirmPassword, "Passwords don't match.");
            return false;
        }
        setValid(confirmPassword);
        return true;
    }

    function validateTerms() {
        const group = terms.closest(".input-group");
        const message = group.querySelector(".error-msg");
        if (!terms.checked) {
            group.classList.add("is-invalid");
            message.textContent = "Accept the Terms and Privacy Policy to continue.";
            return false;
        }
        group.classList.remove("is-invalid");
        message.textContent = "";
        return true;
    }

    /* ---------- Check fields when the user leaves them ---------- */
    [
        [fullName, validateName],
        [email, validateEmail],
        [password, validatePassword],
        [confirmPassword, validateConfirm],
    ].forEach(([input, validate]) => {
        input.addEventListener("blur", validate);
        input.addEventListener("input", () => {
            // Once a field shows an error, re-check it on every keystroke
            if (input.closest(".input-group").classList.contains("is-invalid")) validate();
        });
    });

    terms.addEventListener("change", validateTerms);

    /* ---------- Google / Apple buttons ---------- */
    document.querySelectorAll(".social-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            // TODO: connect Google / Apple sign-up (Supabase or Firebase)
            showToast(`${btn.dataset.provider} sign-up isn't connected yet.`, "error");
        });
    });

    /* ---------- Submit ---------- */
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const results = [
            validateName(),
            validateEmail(),
            validatePassword(),
            validateConfirm(),
            validateTerms(),
        ];

        if (results.includes(false)) {
            const firstInvalid = form.querySelector(".is-invalid input");
            if (firstInvalid) firstInvalid.focus();
            showToast("Fix the highlighted fields and try again.", "error");
            return;
        }

        submitBtn.disabled = true;
        submitBtn.classList.add("is-loading");

        try {
            // TODO: replace this fake delay with your real sign-up request, for example:
            // await supabase.auth.signUp({ email: email.value, password: password.value });
            await new Promise((resolve) => setTimeout(resolve, 1500));

            showToast("Account created. Redirecting to Sign In...", "success");
            setTimeout(() => (window.location.href = "signin.html"), 1500);
        } catch (error) {
            showToast("We couldn't create your account. Try again.", "error");
            submitBtn.disabled = false;
            submitBtn.classList.remove("is-loading");
        }
    });
});
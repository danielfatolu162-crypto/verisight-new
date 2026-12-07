/* =========================================================
   VeriSight AI : reset.js
   Show/hide password, strength bar, validation,
   loading button, success view.
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("resetForm");
    if (!form) return;

    /* ---------- Grab elements ---------- */
    const password = document.getElementById("password");
    const confirmPassword = document.getElementById("confirmPassword");
    const submitBtn = form.querySelector(".submit-btn");
    const strengthBar = form.querySelector(".strength");
    const strengthText = form.querySelector(".strength-text");
    const formView = document.getElementById("formView");
    const successView = document.getElementById("successView");
    const toast = document.getElementById("toast");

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
        strengthText.textContent = password.value ? strengthLabels[score] : "";

        if (confirmPassword.value) validateConfirm();
    });

    /* ---------- Validators (return true when OK) ---------- */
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

    /* ---------- Check fields when the user leaves them ---------- */
    [
        [password, validatePassword],
        [confirmPassword, validateConfirm],
    ].forEach(([input, validate]) => {
        input.addEventListener("blur", () => {
            if (input.value) validate();
        });
        input.addEventListener("input", () => {
            if (input.closest(".input-group").classList.contains("is-invalid")) validate();
        });
    });

    /* ---------- Submit ---------- */
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const results = [validatePassword(), validateConfirm()];

        if (results.includes(false)) {
            const firstInvalid = form.querySelector(".is-invalid input");
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        submitBtn.disabled = true;
        submitBtn.classList.add("is-loading");

        try {
            // TODO: replace this fake delay with your real request, for example (Supabase):
            // const { error } = await supabase.auth.updateUser({ password: password.value });
            // if (error) throw error;
            await new Promise((resolve) => setTimeout(resolve, 1200));

            formView.hidden = true;
            successView.hidden = false;
            successView.focus();
        } catch (error) {
            showToast("We couldn't update your password. Try again.", "error");
        } finally {
            submitBtn.disabled = false;
            submitBtn.classList.remove("is-loading");
        }
    });
});
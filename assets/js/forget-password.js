/* =========================================================
   VeriSight AI : forgot.js
   Email validation, loading button, success view, resend timer.
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("forgotForm");
    if (!form) return;

    /* ---------- Grab elements ---------- */
    const email = document.getElementById("email");
    const submitBtn = form.querySelector(".submit-btn");
    const formView = document.getElementById("formView");
    const successView = document.getElementById("successView");
    const sentTo = document.getElementById("sentTo");
    const resendBtn = document.getElementById("resendBtn");
    const changeEmailBtn = document.getElementById("changeEmailBtn");
    const toast = document.getElementById("toast");

    const RESEND_SECONDS = 30;
    let cooldownTimer = null;

    /* ---------- Helpers ---------- */
    function showToast(message, type = "success") {
        toast.textContent = message;
        toast.className = `toast show ${type}`;
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("show"), 3500);
    }

    function setError(message) {
        const group = email.closest(".input-group");
        group.classList.add("is-invalid");
        group.classList.remove("is-valid");
        group.querySelector(".error-msg").textContent = message;
    }

    function setValid() {
        const group = email.closest(".input-group");
        group.classList.remove("is-invalid");
        group.classList.add("is-valid");
        group.querySelector(".error-msg").textContent = "";
    }

    function validateEmail() {
        const value = email.value.trim();
        if (!value) {
            setError("Enter your email address.");
            return false;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
            setError("Enter a valid email address, like you@example.com.");
            return false;
        }
        setValid();
        return true;
    }

    /* ---------- The request that sends the email ---------- */
    async function sendResetLink(address) {
        // TODO: replace this fake delay with your real request, for example:
        // const { error } = await supabase.auth.resetPasswordForEmail(address);
        // if (error) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1200));
    }

    /* ---------- Resend countdown ---------- */
    function startCooldown() {
        let seconds = RESEND_SECONDS;
        resendBtn.disabled = true;
        resendBtn.textContent = `Resend in ${seconds}s`;

        clearInterval(cooldownTimer);
        cooldownTimer = setInterval(() => {
            seconds--;
            if (seconds <= 0) {
                clearInterval(cooldownTimer);
                resendBtn.disabled = false;
                resendBtn.textContent = "Resend link";
            } else {
                resendBtn.textContent = `Resend in ${seconds}s`;
            }
        }, 1000);
    }

    /* ---------- Check the email while typing ---------- */
    email.addEventListener("blur", () => {
        if (email.value) validateEmail();
    });
    email.addEventListener("input", () => {
        if (email.closest(".input-group").classList.contains("is-invalid")) validateEmail();
    });

    /* ---------- Submit ---------- */
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!validateEmail()) {
            email.focus();
            return;
        }

        submitBtn.disabled = true;
        submitBtn.classList.add("is-loading");

        try {
            await sendResetLink(email.value.trim());

            sentTo.textContent = email.value.trim();
            formView.hidden = true;
            successView.hidden = false;
            successView.focus();
            startCooldown();
        } catch (error) {
            showToast("We couldn't send the link. Try again.", "error");
        } finally {
            submitBtn.disabled = false;
            submitBtn.classList.remove("is-loading");
        }
    });

    /* ---------- Resend ---------- */
    resendBtn.addEventListener("click", async () => {
        if (resendBtn.disabled) return;
        resendBtn.disabled = true;
        resendBtn.textContent = "Sending...";

        try {
            await sendResetLink(email.value.trim());
            showToast("Reset link sent again.", "success");
        } catch (error) {
            showToast("We couldn't send the link. Try again.", "error");
        }
        startCooldown();
    });

    /* ---------- Use a different email ---------- */
    changeEmailBtn.addEventListener("click", () => {
        clearInterval(cooldownTimer);
        successView.hidden = true;
        formView.hidden = false;
        email.focus();
        email.select();
    });
});
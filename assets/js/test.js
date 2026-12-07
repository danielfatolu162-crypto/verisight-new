// ===============================
// VeriSight AI - Forgot Password
// ===============================

document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("forgotForm");
    const formView = document.getElementById("formView");
    const successView = document.getElementById("successView");
    const sentTo = document.getElementById("sentTo");

    const resendBtn = document.getElementById("resendBtn");
    const changeEmailBtn = document.getElementById("changeEmailBtn");

    let currentEmail = "";

    form.addEventListener("submit", async (e) => {

        e.preventDefault();

        currentEmail = document.getElementById("email").value.trim();

        if (!currentEmail) {
            alert("Please enter your email.");
            return;
        }

        try {

            const response = await fetch(
                "http://localhost:5000/api/auth/forgot-password",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: currentEmail
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message);
                return;
            }

            // Save token temporarily (development only)
            localStorage.setItem("resetToken", data.resetToken);

            sentTo.textContent = currentEmail;

            formView.hidden = true;
            successView.hidden = false;

            successView.focus();

            console.log("Reset Token:", data.resetToken);

        } catch (error) {

            console.error(error);

            alert("Server Error");

        }

    });

    // ==========================
    // RESEND LINK
    // ==========================

    resendBtn.addEventListener("click", async () => {

        if (!currentEmail) return;

        try {

            const response = await fetch(
                "http://localhost:5000/api/auth/forgot-password",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: currentEmail
                    })
                }
            );

            const data = await response.json();

            if (response.ok) {

                localStorage.setItem(
                    "resetToken",
                    data.resetToken
                );

                alert("A new reset link has been generated.");

            } else {

                alert(data.message);

            }

        } catch (error) {

            console.error(error);

            alert("Server Error");

        }

    });

    // ==========================
    // CHANGE EMAIL
    // ==========================

    changeEmailBtn.addEventListener("click", () => {

        successView.hidden = true;
        formView.hidden = false;

        document.getElementById("email").focus();

    });

});
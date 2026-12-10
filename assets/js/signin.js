// assets/js/signin.js

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("signinForm");

    if (!form) {
        console.error("signinForm not found.");
        return;
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        try {
            const response = await fetch("http://localhost:5000/api/auth/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

            if (data.success) {
                localStorage.setItem("token", data.token);
                localStorage.setItem(
    "verisight_user",
    JSON.stringify({
        fullName: data.user.fullname,
        email: data.user.email,
        avatarUrl: ""
    })
);

                alert("Login successful!");

                window.location.href = "../dashboard/dashboard.html";
            } else {
                alert(data.message);
            }

        } catch (error) {
            console.error(error);
            alert("Server Error");
        }
    });
});
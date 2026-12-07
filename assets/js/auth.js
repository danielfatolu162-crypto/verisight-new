// Show / hide password
const toggleBtn = document.querySelector(".toggle-password");
const passwordInput = document.getElementById("password");

if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener("click", () => {
        const isHidden = passwordInput.type === "password";
        passwordInput.type = isHidden ? "text" : "password";
        toggleBtn.innerHTML = isHidden
            ? '<i class="fa-regular fa-eye-slash"></i>'
            : '<i class="fa-regular fa-eye"></i>';
    });
}

// Form submit (placeholder until the backend is ready)
const form = document.getElementById("signinForm");

if (form) {
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        console.log("Sign in submitted");
        // Later: connect to your backend / Firebase / Supabase here
    });
}

document.addEventListener("DOMContentLoaded", () => {
  const ADMIN_SESSION_KEY = "pjp_admin_session";
  const form = document.getElementById("admin-login-form");
  const emailInput = document.getElementById("admin-email");
  const passwordInput = document.getElementById("admin-password");

  if (!form || !emailInput || !passwordInput) return;

  let alertBanner = form.parentElement.querySelector(".auth-alert");
  if (!alertBanner) {
    alertBanner = document.createElement("div");
    alertBanner.className = "alert alert-danger auth-alert";
    alertBanner.setAttribute("role", "alert");
    form.parentElement.insertBefore(alertBanner, form);
  }

  function showAlert(message) {
    alertBanner.textContent = message;
    alertBanner.classList.add("show");
  }

  function clearAlert() {
    alertBanner.textContent = "";
    alertBanner.classList.remove("show");
  }

  emailInput.addEventListener("input", clearAlert);
  passwordInput.addEventListener("input", clearAlert);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value
      })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert(data.error || "Invalid staff email or password. Access denied.");
      passwordInput.value = "";
      passwordInput.focus();
      return;
    }

    form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput.value.trim(),
          password: passwordInput.value
        })
      });

      const data = await res.json();
      if (!res.ok) {
        showAlert(data.error || "Invalid staff email or password. Access denied.");
        passwordInput.value = "";
        passwordInput.focus();
        return;
      }

      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(data));
      window.location.href = "stock-management.html";
    } catch (err) {
      console.error("Login request failed:", err);
      showAlert("Cannot reach server. Make sure you opened http://localhost:3000/admin.html.");
    }
  });
  });
});
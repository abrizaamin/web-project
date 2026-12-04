/* admin-login.js - Separate admin login (users se bilkul alag) */
(function () {
  if (getCurrentAdmin()) { window.location.replace("dashboard.html"); return; }
  const form = document.getElementById("adminLoginForm");
  const err = document.getElementById("adminLoginError");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    const email = cleanText(document.getElementById("adminEmail").value, LIMITS.email).toLowerCase();
    const password = document.getElementById("adminPassword").value;
    if (!Validate.email(email) || !password) { err.textContent = "Enter email and password."; return; }
    const lock = loginLockInfo("admin", email);
    if (lock.locked) { err.textContent = `Too many attempts. Try again in ${lock.minutes} minute(s).`; return; }

    const btn = form.querySelector("button");
    btn.disabled = true;
    try {
      const admin = getAdmins().find((a) => a.email.toLowerCase() === email);
      const ok = await verifyPassword(admin || { salt: "00000000000000000000000000000000", passwordHash: "x" }, password) && Boolean(admin);
      if (!ok) {
        recordLoginAttempt("admin", email, false);
        err.textContent = "Invalid credentials.";
        btn.disabled = false;
        return;
      }
      recordLoginAttempt("admin", email, true);
      Store.set("adminSession", { adminId: admin.id, token: randomHex(16), expiresAt: Date.now() + 30 * 60 * 1000 });
      window.location.replace("dashboard.html");
    } catch (ex) {
      err.textContent = ex.message || "Login failed.";
      btn.disabled = false;
    }
  });
})();

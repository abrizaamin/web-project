/* auth.js - Buyer signup & login for buyers + sellers (Member 1)
   - Password PBKDF2 hash (plain text kabhi save nahi hota)
   - 5 galat tries ke baad 10 minute lock
   - Sellers ka signup alag page par hai: seller-register.html (CNIC, bank etc.) */

function setFieldError(inputId, msg) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(inputId + "Msg");
  if (input) {
    input.classList.toggle("input-invalid", Boolean(msg));
    input.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  if (box) box.textContent = msg || "";
  return !msg;
}

function attachPasswordToggles() {
  document.querySelectorAll("[data-toggle-pw]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.getAttribute("data-toggle-pw"));
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide password" : "Show password";
    });
  });
}

function attachStrengthMeter(inputId, meterId) {
  const input = document.getElementById(inputId);
  const bar = document.querySelector(`#${meterId} span`);
  if (!input || !bar) return;
  input.addEventListener("input", () => {
    const missing = Validate.passwordIssues(input.value).length;
    const score = Math.max(0, 5 - missing);
    const colors = ["#c0443c", "#c0443c", "#d98a2b", "#d9b42b", "#8fae5a", "#5e7345"];
    bar.style.width = `${(score / 5) * 100}%`;
    bar.style.background = colors[score];
  });
}

function redirectAfterLogin(user) {
  const next = safeNext(new URLSearchParams(window.location.search).get("next"), "");
  if (user.role === "seller") { window.location.href = "dashboard.html"; return; }
  window.location.href = next || ROOT + "index.html";
}

/* ---------- Buyer signup ---------- */
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  if (getCurrentUser()) redirectAfterLogin(getCurrentUser());
  attachPasswordToggles();
  attachStrengthMeter("password", "pwMeter");

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = document.getElementById("error");
    err.textContent = "";
    const btn = signupForm.querySelector("button[type=submit]");

    const name = cleanText(document.getElementById("name").value, LIMITS.name);
    const email = cleanText(document.getElementById("email").value, LIMITS.email).toLowerCase();
    const phone = Validate.normalizePhone(document.getElementById("phone").value);
    const password = document.getElementById("password").value;
    const confirm = document.getElementById("confirm").value;
    const terms = document.getElementById("terms").checked;
    const pwIssues = Validate.passwordIssues(password);

    let ok = true;
    ok = setFieldError("name", Validate.name(name) ? "" : "Enter your real name (letters only, 2-60 characters).") && ok;
    ok = setFieldError("email", Validate.email(email) ? "" : "Enter a valid email, e.g. ali@gmail.com") && ok;
    ok = setFieldError("phone", Validate.phone(phone) ? "" : "Enter a valid mobile number, e.g. 03001234567") && ok;
    ok = setFieldError("password", pwIssues.length ? `Password needs ${pwIssues.join(", ")}.` : "") && ok;
    ok = setFieldError("confirm", password === confirm ? "" : "Passwords do not match.") && ok;
    if (!terms) { err.textContent = "Please accept the terms to continue."; ok = false; }
    if (!ok) return;

    if (findUserByEmail(email)) { setFieldError("email", "This email is already registered. Try logging in."); return; }
    if (getUsers().some((u) => u.phone === phone)) { setFieldError("phone", "This phone number is already used by another account."); return; }

    btn.disabled = true;
    try {
      const creds = await makeCredentials(password);
      const newUser = {
        id: "u" + Date.now() + randomHex(3), name, email, phone, role: "buyer", status: "active",
        ...creds, addresses: [], createdAt: new Date().toISOString()
      };
      const users = getUsers();
      users.push(newUser);
      if (!saveUsers(users)) throw new Error("Could not save your account.");
      createSession(newUser);
      redirectAfterLogin(newUser);
    } catch (ex) {
      err.textContent = ex.message || "Something went wrong. Please try again.";
      btn.disabled = false;
    }
  });
}

/* ---------- Login (buyers + sellers) ---------- */
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  attachPasswordToggles();
  const already = getCurrentUser();
  if (already) redirectAfterLogin(already);

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("error");
    errEl.textContent = "";
    const btn = loginForm.querySelector("button[type=submit]");
    const email = cleanText(document.getElementById("email").value, LIMITS.email).toLowerCase();
    const password = document.getElementById("password").value;

    if (!Validate.email(email) || !password) { errEl.textContent = "Please enter your email and password."; return; }

    const lock = loginLockInfo("user", email);
    if (lock.locked) { errEl.textContent = `Too many wrong attempts. Try again in ${lock.minutes} minute(s).`; return; }

    btn.disabled = true;
    try {
      const user = findUserByEmail(email);
      let valid = false;
      if (user && user.legacyPassword !== undefined) {
        // purana plain-text account: ek dafa match karo, phir hash mein badal do
        valid = safeEqual(user.legacyPassword, password);
        if (valid) {
          const creds = await makeCredentials(password);
          const users = getUsers();
          const idx = users.findIndex((u) => u.id === user.id);
          delete users[idx].legacyPassword;
          Object.assign(users[idx], creds);
          saveUsers(users);
        }
      } else {
        // user na mile tab bhi hash chalao, taake timing se pata na chale
        valid = await verifyPassword(user || { salt: "00000000000000000000000000000000", passwordHash: "x" }, password) && Boolean(user);
      }

      if (!valid) {
        recordLoginAttempt("user", email, false);
        errEl.textContent = "Wrong email or password."; // generic message (email exist karti hai ya nahi, ye nahi batate)
        btn.disabled = false;
        return;
      }
      if (user.status === "blocked") {
        errEl.textContent = "This account has been blocked. Please contact support.";
        btn.disabled = false;
        return;
      }
      recordLoginAttempt("user", email, true);
      createSession(user);
      redirectAfterLogin(user);
    } catch (ex) {
      errEl.textContent = ex.message || "Login failed. Please try again.";
      btn.disabled = false;
    }
  });
}

/* profile.js - Profile, saved addresses, password change (Member 1)
   Address shape: { label, street, city, phone } */
(function () {
  const session = requireLogin();
  if (!session) return;
  const $ = (id) => document.getElementById(id);

  function me() { return publicUser(getUserById(session.id)); }

  function msg(id, text, ok) {
    const el = $(id);
    el.textContent = text || "";
    el.style.color = ok ? "var(--matcha-deep)" : "";
  }

  function render() {
    const u = me();
    $("pName").textContent = u.name;
    $("pEmail").textContent = u.email;
    $("pRole").textContent = u.role === "seller" ? "Seller" : "Buyer";
    $("pInitial").textContent = String(u.name || "?").charAt(0).toUpperCase();
    $("editName").value = u.name;
    $("editPhone").value = u.phone || "";
    const addrs = u.addresses || [];
    $("addressList").innerHTML = addrs.length ? addrs.map((a, i) => `
      <div class="addr-card">
        <strong>${esc(a.label)}</strong>
        <p>${esc(a.street)}<br>${esc(a.city)} &bull; ${esc(a.phone)}</p>
        <button type="button" class="link-btn" data-del="${i}">Remove</button>
      </div>`).join("") : `<p class="muted">No saved addresses yet. Add one below so checkout is quicker.</p>`;
  }

  $("aCity").innerHTML = CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");

  $("nameForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = cleanText($("editName").value, LIMITS.name);
    const phone = Validate.normalizePhone($("editPhone").value);
    if (!Validate.name(name)) { msg("nameMsg", "Please enter a valid name (letters only)."); return; }
    if (!Validate.phone(phone)) { msg("nameMsg", "Please enter a valid mobile number, e.g. 03001234567."); return; }
    if (getUsers().some((u) => u.id !== session.id && u.phone === phone)) { msg("nameMsg", "This number is used by another account."); return; }
    updateUser(session.id, { name, phone });
    msg("nameMsg", "Saved!", true);
    render();
    renderNavbar();
  });

  $("addrForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const a = {
      label: cleanText($("aLabel").value, LIMITS.label),
      street: cleanText($("aStreet").value, LIMITS.street),
      city: $("aCity").value,
      phone: Validate.normalizePhone($("aPhone").value)
    };
    if (!a.label) { msg("addrMsg", "Please add a label like Home or Office."); return; }
    if (a.street.length < 10) { msg("addrMsg", "Please enter the full street address."); return; }
    if (!Validate.phone(a.phone)) { msg("addrMsg", "Please enter a valid mobile number, e.g. 03001234567."); return; }
    if (!CITIES.includes(a.city)) { msg("addrMsg", "Please choose a city."); return; }
    const list = me().addresses || [];
    if (list.length >= 10) { msg("addrMsg", "You can save up to 10 addresses."); return; }
    updateUser(session.id, { addresses: [...list, a] });
    e.target.reset();
    msg("addrMsg", "Address saved.", true);
    render();
  });

  $("addressList").addEventListener("click", (e) => {
    const i = e.target.dataset ? e.target.dataset.del : undefined;
    if (i === undefined) return;
    const list = (me().addresses || []).slice();
    list.splice(Number(i), 1);
    updateUser(session.id, { addresses: list });
    render();
  });

  $("pwForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cur = $("pwCurrent").value, nw = $("pwNew").value, cf = $("pwConfirm").value;
    const issues = Validate.passwordIssues(nw);
    if (issues.length) { msg("pwMsg", `New password needs ${issues.join(", ")}.`); return; }
    if (nw !== cf) { msg("pwMsg", "New passwords do not match."); return; }
    const full = getUserById(session.id);
    if (!(await verifyPassword(full, cur))) { msg("pwMsg", "Current password is wrong."); return; }
    updateUser(session.id, await makeCredentials(nw));
    e.target.reset();
    msg("pwMsg", "Password updated.", true);
  });

  render();
})();

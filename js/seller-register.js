/* seller-register.js - Multi-step seller registration (Daraz style).
   Account -> Business -> CNIC -> Bank. Submit ke baad status "pending" rehta hai
   jab tak admin approve na kare. Approve hone par hi shop live hoti hai. */
(function () {
  const form = document.getElementById("sellerRegForm");
  if (!form) return;

  const existing = getCurrentUser();
  if (existing) {
    window.location.href = existing.role === "seller" ? "dashboard.html" : "profile.html";
    return;
  }

  const BANKS = ["Allied Bank", "Askari Bank", "Bank Alfalah", "Bank Al Habib", "BankIslami", "Faysal Bank", "Habib Bank (HBL)",
    "Habib Metropolitan", "JS Bank", "MCB Bank", "Meezan Bank", "National Bank of Pakistan", "Soneri Bank",
    "Standard Chartered", "United Bank (UBL)", "Easypaisa (Telenor Microfinance)", "JazzCash (Mobilink Microfinance)"];

  const $ = (id) => document.getElementById(id);
  const strip = $("planStrip");
  if (strip) strip.innerHTML = SELLER_PLANS.map((p) => `
    <div class="plan-mini"><strong>${esc(p.name)}</strong><span>${formatPKR(p.price)}</span>${p.note ? `<em>${esc(p.note)}</em>` : `<em>${p.days} days</em>`}</div>`).join("");
  const steps = Array.from(form.querySelectorAll(".sr-step"));
  const stepLabels = Array.from(document.querySelectorAll("#srSteps li"));
  const images = { front: "", back: "" };
  let current = 0;

  $("srCategory").innerHTML = `<option value="">Choose...</option>` +
    CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(categoryEmoji(c))} ${esc(categoryLabel(c))}</option>`).join("");
  $("srCity").innerHTML = `<option value="">Choose...</option>` + CITIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  $("srBank").innerHTML = `<option value="">Choose your bank...</option>` + BANKS.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");

  // DOB: aaj se 18 saal pehle tak hi
  const maxDob = new Date();
  maxDob.setFullYear(maxDob.getFullYear() - 18);
  $("srDob").max = maxDob.toISOString().slice(0, 10);

  attachPasswordToggles();
  attachStrengthMeter("srPassword", "srPwMeter");

  // CNIC auto-dash: 3520212345671 -> 35202-1234567-1
  $("srCnic").addEventListener("input", (e) => {
    const d = e.target.value.replace(/\D/g, "").slice(0, 13);
    let out = d.slice(0, 5);
    if (d.length > 5) out += "-" + d.slice(5, 12);
    if (d.length > 12) out += "-" + d.slice(12);
    e.target.value = out;
  });
  $("srIban").addEventListener("input", (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);
  });

  form.querySelectorAll('input[name="srBizType"]').forEach((r) => r.addEventListener("change", () => {
    $("srNtnWrap").hidden = form.querySelector('input[name="srBizType"]:checked').value !== "company";
  }));

  function wireUpload(inputId, key) {
    $(inputId).addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      const preview = $(inputId + "Preview");
      images[key] = "";
      preview.innerHTML = "";
      if (!file) return;
      try {
        images[key] = await compressImage(file, 900, 0.7);
        const img = document.createElement("img");
        img.src = images[key];
        img.alt = "CNIC preview";
        preview.appendChild(img);
        setFieldError(inputId, "");
      } catch (ex) {
        e.target.value = "";
        setFieldError(inputId, ex.message);
      }
    });
  }
  wireUpload("srCnicFront", "front");
  wireUpload("srCnicBack", "back");

  function shopNameTaken(name) {
    const n = name.trim().toLowerCase();
    return getShops().some((s) => String(s.name).trim().toLowerCase() === n)
      || getUsers().some((u) => u.role === "seller" && u.sellerProfile && u.sellerStatus !== "rejected"
        && String(u.sellerProfile.shopName).trim().toLowerCase() === n);
  }

  function readAll() {
    return {
      name: cleanText($("srName").value, LIMITS.name),
      email: cleanText($("srEmail").value, LIMITS.email).toLowerCase(),
      phone: Validate.normalizePhone($("srPhone").value),
      password: $("srPassword").value,
      confirm: $("srConfirm").value,
      shopName: cleanText($("srShopName").value, 40),
      category: $("srCategory").value,
      businessType: form.querySelector('input[name="srBizType"]:checked').value,
      ntn: cleanText($("srNtn").value, 9),
      city: $("srCity").value,
      address: cleanText($("srAddress").value, LIMITS.street),
      cnic: Validate.normalizeCnic($("srCnic").value),
      dob: $("srDob").value,
      bank: $("srBank").value,
      accountTitle: cleanText($("srAccTitle").value, LIMITS.name),
      iban: $("srIban").value.replace(/\s/g, "").toUpperCase()
    };
  }

  function validateStep(i) {
    const d = readAll();
    let ok = true;
    const check = (id, cond, msg) => { ok = setFieldError(id, cond ? "" : msg) && ok; };
    if (i === 0) {
      const pw = Validate.passwordIssues(d.password);
      check("srName", Validate.name(d.name), "Enter your full name as written on your CNIC.");
      check("srEmail", Validate.email(d.email), "Enter a valid email address.");
      if (Validate.email(d.email)) check("srEmail", !findUserByEmail(d.email), "This email is already registered. Please log in.");
      check("srPhone", Validate.phone(d.phone), "Enter a valid mobile number, e.g. 03001234567.");
      if (Validate.phone(d.phone)) check("srPhone", !getUsers().some((u) => u.phone === d.phone), "This phone number is already registered.");
      check("srPassword", !pw.length, `Password needs ${pw.join(", ")}.`);
      check("srConfirm", d.password === d.confirm && d.confirm, "Passwords do not match.");
    }
    if (i === 1) {
      check("srShopName", d.shopName.length >= 3 && /^[A-Za-z0-9؀-ۿ &'.-]+$/.test(d.shopName), "Shop name must be 3-40 letters/numbers.");
      if (d.shopName.length >= 3) check("srShopName", !shopNameTaken(d.shopName), "This shop name is already taken.");
      check("srCategory", CATEGORIES.includes(d.category), "Please choose your main category.");
      check("srCity", CITIES.includes(d.city), "Please choose your city.");
      check("srAddress", d.address.length >= 10, "Please enter your full pickup address.");
      if (d.businessType === "company") check("srNtn", /^[0-9]{7}(-?[0-9])?$/.test(d.ntn), "Enter a valid NTN, e.g. 1234567-8.");
    }
    if (i === 2) {
      check("srCnic", Validate.cnic(d.cnic), "Enter a valid 13-digit CNIC, e.g. 35202-1234567-1.");
      if (Validate.cnic(d.cnic)) {
        check("srCnic", !getUsers().some((u) => u.sellerProfile && Validate.normalizeCnic(u.sellerProfile.cnic) === d.cnic && u.sellerStatus !== "rejected"),
          "A seller account with this CNIC already exists.");
      }
      check("srDob", Validate.ageAtLeast(d.dob, 18), "You must be at least 18 years old.");
      check("srCnicFront", Boolean(images.front), "Please upload a clear photo of your CNIC front.");
      check("srCnicBack", Boolean(images.back), "Please upload a clear photo of your CNIC back.");
    }
    if (i === 3) {
      check("srBank", Boolean(d.bank), "Please choose your bank.");
      check("srAccTitle", Validate.name(d.accountTitle), "Enter the account title exactly as in your bank.");
      check("srIban", Validate.iban(d.iban), "This IBAN is not valid. Please check it again (24 characters, starts with PK).");
      check("srTerms", $("srTerms").checked, "Please accept the seller terms.");
    }
    return ok;
  }

  function renderReview() {
    const d = readAll();
    const rows = [
      ["Name", d.name], ["Email", d.email], ["Mobile", d.phone],
      ["Shop name", d.shopName], ["Category", categoryLabel(d.category)], ["Business type", d.businessType === "company" ? `Registered (NTN ${d.ntn})` : "Individual"],
      ["City", d.city], ["Pickup address", d.address], ["CNIC", maskCnic(d.cnic)], ["CNIC photos", images.front && images.back ? "Front and back uploaded" : "Missing"]
    ];
    $("srReview").innerHTML = rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  }

  function show(i) {
    current = i;
    steps.forEach((s, idx) => { s.hidden = idx !== i; });
    stepLabels.forEach((li, idx) => {
      li.classList.toggle("is-active", idx === i);
      li.classList.toggle("is-done", idx < i);
    });
    $("srBack").hidden = i === 0;
    $("srNext").hidden = i === steps.length - 1;
    $("srSubmit").hidden = i !== steps.length - 1;
    $("srError").textContent = "";
    if (i === steps.length - 1) renderReview();
    const firstInput = steps[i].querySelector("input, select");
    if (firstInput) firstInput.focus();
  }

  $("srNext").addEventListener("click", () => {
    if (!validateStep(current)) { $("srError").textContent = "Please fix the highlighted fields."; return; }
    show(current + 1);
  });
  $("srBack").addEventListener("click", () => show(current - 1));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    for (let i = 0; i < steps.length; i++) {
      if (!validateStep(i)) { show(i); $("srError").textContent = "Please fix the highlighted fields."; return; }
    }
    const d = readAll();
    const btn = $("srSubmit");
    btn.disabled = true;
    try {
      const creds = await makeCredentials(d.password);
      const now = new Date().toISOString();
      const user = {
        id: "u" + Date.now() + randomHex(3), name: d.name, email: d.email, phone: d.phone,
        role: "seller", status: "active", sellerStatus: "pending", shopId: null,
        ...creds, addresses: [], createdAt: now,
        sellerProfile: {
          phone: d.phone, cnic: d.cnic, dob: d.dob, cnicFront: images.front, cnicBack: images.back,
          businessType: d.businessType, ntn: d.businessType === "company" ? d.ntn : "",
          shopName: d.shopName, category: d.category, shopCity: d.city, pickupAddress: d.address,
          bankName: d.bank, accountTitle: d.accountTitle, iban: d.iban, submittedAt: now
        }
      };
      const users = getUsers();
      users.push(user);
      if (!saveUsers(users)) throw new Error("Could not save. Your CNIC photos may be too large, please retake them at lower resolution.");
      createSession(user);
      window.location.href = "dashboard.html";
    } catch (ex) {
      $("srError").textContent = ex.message || "Something went wrong.";
      btn.disabled = false;
    }
  });

  show(0);
})();

(() => {
  "use strict";

  // ---------- Data ----------
  const PRODUCTS = [
    { id: "30yr_fixed", name: "30-year fixed", rate: 6.125, apr: 6.284, points: 0.6, years: 30 },
    { id: "15yr_fixed", name: "15-year fixed", rate: 5.375, apr: 5.612, points: 0.5, years: 15 },
    { id: "7_6_arm", name: "7/6 ARM", rate: 5.875, apr: 6.441, points: 0.4, years: 30 },
    { id: "30yr_jumbo", name: "30-year jumbo", rate: 6.25, apr: 6.336, points: 0.7, years: 30 },
  ];
  const fmt$ = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const $ = (id) => document.getElementById(id);
  const SESSION_KEY = "pyrite_demo_session";

  // ---------- Demo session (UI state only; Braze keeps its own user state) ----------
  const loadSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || {}; } catch { return {}; } };
  let session = loadSession();
  const saveSession = () => localStorage.setItem(SESSION_KEY, JSON.stringify(session));

  // ---------- Activity log ----------
  function log(msg, cls) {
    const li = document.createElement("li");
    const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    li.innerHTML = `<span class="t">${t}</span>`;
    const span = document.createElement("span");
    span.textContent = msg;
    if (cls) span.className = cls;
    li.appendChild(span);
    $("dp-log").prepend(li);
  }

  // ---------- Braze wrapper ----------
  let braze = null;
  const queue = [];
  const run = (fn) => (braze ? fn(braze) : queue.push(fn));

  function track(name, props) {
    log(`event ${name}${props ? " " + JSON.stringify(props) : ""}`);
    run((b) => { b.logCustomEvent(name, props); b.requestImmediateDataFlush(); });
  }
  function setAttr(key, value) {
    log(`attr ${key} = ${JSON.stringify(value)}`);
    run((b) => b.getUser().setCustomUserAttribute(key, value));
  }
  function identify({ id, first, email }) {
    log(`changeUser("${id}")`, "ok");
    run((b) => {
      b.changeUser(id);
      const u = b.getUser();
      if (first) u.setFirstName(first);
      if (email) u.setEmail(email);
      b.requestImmediateDataFlush();
    });
  }

  async function loadConfig() {
    const fallback = window.PYRITE_CONFIG || {};
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch("/api/config", { signal: ctrl.signal });
      if (r.ok) {
        const c = await r.json();
        if (c.brazeApiKey) return { ...fallback, ...c };
      }
    } catch { /* local preview: no API routes */ }
    return fallback;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.async = true; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function initBraze() {
    const cfg = await loadConfig();
    if (!cfg.brazeApiKey || !cfg.brazeBaseUrl) {
      $("st-sdk").textContent = "not configured (events shown here only)";
      log("Braze not configured — add keys to config.js or Vercel env vars", "err");
      return;
    }
    try {
      await loadScript(`https://js.appboycdn.com/web-sdk/${cfg.brazeSdkVersion || "5.6"}/braze.min.js`);
      const b = window.braze;
      b.initialize(cfg.brazeApiKey, { baseUrl: cfg.brazeBaseUrl, enableLogging: true });
      b.automaticallyShowInAppMessages();
      b.openSession();
      braze = b;
      $("st-sdk").textContent = `connected · ${cfg.brazeBaseUrl}`;
      log("Braze SDK initialized", "ok");
      queue.splice(0).forEach((fn) => fn(b));
      refreshState();
    } catch (e) {
      $("st-sdk").textContent = "failed to load";
      log(`Braze SDK failed to load: ${e.message || e}`, "err");
    }
  }

  // Works whether the SDK getter is sync (returns a value) or callback-based.
  function readValue(getter, cb) {
    let done = false;
    const r = getter((v) => { if (!done) { done = true; cb(v); } });
    if (r !== undefined && !done) { done = true; cb(r); }
  }

  function refreshState() {
    const known = session.id;
    $("st-user").textContent = known ? `known · ${session.id}` : "anonymous";
    if (braze) {
      readValue((cb) => braze.getDeviceId(cb), (v) => ($("st-device").textContent = v || "—"));
      readValue((cb) => braze.getUser().getUserId(cb), (v) => {
        $("st-user").textContent = v ? `known · ${v}` : "anonymous";
      });
    }
    renderAuth();
  }

  // ---------- Header auth ----------
  function renderAuth() {
    const area = $("auth-area");
    if (session.id) {
      area.innerHTML = "";
      const who = document.createElement("span");
      who.className = "who";
      who.textContent = `Hi, ${session.first || session.id}`;
      const out = document.createElement("button");
      out.className = "btn btn-ghost";
      out.textContent = "Log out";
      out.onclick = resetVisitor;
      area.append(who, out);
    } else {
      area.innerHTML = `
        <button class="btn btn-primary" data-open-login="signup">Sign up</button>
        <button class="btn btn-ghost" data-open-login="login">Log in</button>`;
      area.querySelectorAll("[data-open-login]").forEach((b) => (b.onclick = () => openLogin(b.dataset.openLogin)));
    }
  }

  // ---------- Login dialog ----------
  let afterLogin = null;
  function openLogin(mode = "login", then = null) {
    afterLogin = then;
    $("login-title").textContent = mode === "signup" ? "Create your account" : "Log in";
    $("login-submit").textContent = mode === "signup" ? "Sign up" : "Log in";
    $("login-form").dataset.mode = mode;
    $("login-dialog").showModal();
  }
  $("login-cancel").onclick = () => $("login-dialog").close();
  $("login-form").addEventListener("submit", (e) => {
    const id = $("login-id").value.trim();
    if (!id) { e.preventDefault(); return; }
    const first = $("login-first").value.trim();
    const email = $("login-email").value.trim();
    const mode = $("login-form").dataset.mode;
    session = { id, first, email, primaryId: id };
    saveSession();
    identify(session);
    track(mode === "signup" ? "account_created" : "signed_in", { source: "mortgage_page" });
    refreshState();
    if (afterLogin) { afterLogin(); afterLogin = null; }
  });

  // ---------- Rates ----------
  let selected = PRODUCTS[0];
  function renderRates() {
    const grid = $("rate-grid");
    grid.innerHTML = "";
    PRODUCTS.forEach((p) => {
      const card = document.createElement("article");
      card.className = "rate-card" + (p.id === selected.id ? " selected" : "");
      card.innerHTML = `
        <h3>${p.name}</h3>
        <div class="rate">${p.rate.toFixed(3)}%</div>
        <div class="apr">${p.apr.toFixed(3)}% APR</div>
        <div class="pts">${p.points} points</div>`;
      const btn = document.createElement("button");
      btn.className = "btn btn-ghost";
      btn.textContent = "View details";
      btn.onclick = () => {
        selected = p;
        $("calc-product").value = p.id;
        renderRates(); updateCalc();
        track("mortgage_rate_viewed", { product: p.id, rate: p.rate, apr: p.apr });
        setAttr("last_viewed_mortgage_product", p.id);
        document.getElementById("calculator").scrollIntoView({ behavior: "smooth" });
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
    $("calc-product").innerHTML = PRODUCTS.map((p) => `<option value="${p.id}">${p.name} · ${p.rate.toFixed(3)}%</option>`).join("");
    $("calc-product").value = selected.id;
  }

  // ---------- Calculator ----------
  function monthlyPayment(principal, ratePct, years) {
    const r = ratePct / 100 / 12, n = years * 12;
    return r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  }
  function calcValues() {
    const price = +$("calc-price").value || 0;
    const down = Math.min(+$("calc-down").value || 0, price);
    const p = PRODUCTS.find((x) => x.id === $("calc-product").value) || selected;
    return { price, down, p, pay: Math.round(monthlyPayment(price - down, p.rate, p.years)) };
  }
  function updateCalc() { $("calc-payment").textContent = fmt$(calcValues().pay) + "/mo"; }
  ["calc-price", "calc-down", "calc-product"].forEach((id) => $(id).addEventListener("input", updateCalc));
  $("calc-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const { price, down, p, pay } = calcValues();
    track("mortgage_estimate_saved", { product: p.id, home_price: price, down_payment: down, monthly_payment: pay });
    setAttr("mortgage_estimated_payment", pay);
    setAttr("mortgage_home_price", price);
  });

  // ---------- Pre-qualification ----------
  function startPrequal() {
    const go = () => track("prequalification_started", { product: calcValues().p.id });
    if (session.id) go(); else openLogin("login", go);
  }
  $("prequal-hero").onclick = startPrequal;
  $("prequal-bottom").onclick = startPrequal;
  document.querySelectorAll("[data-track]").forEach((el) =>
    el.addEventListener("click", () => track(el.dataset.track, { cta: el.dataset.cta }))
  );

  // ---------- Duplicate demo ----------
  $("btn-dup").onclick = () => {
    if (!session.primaryId) { log("Log in first so there is a primary profile to duplicate", "err"); return; }
    const dupId = $("dup-id").value.trim() || session.email;
    if (!dupId) { log("Enter a duplicate external ID (or log in with an email)", "err"); return; }
    if (dupId === session.primaryId) { log("Duplicate ID must differ from the primary ID", "err"); return; }
    session.dupId = dupId;
    session.id = dupId;
    saveSession();
    log(`Simulating a second login system that keys users by "${dupId}"`);
    identify({ id: dupId, first: session.first, email: session.email });
    track("signed_in", { source: "mortgage_app_email_login" });
    log(`Duplicate created: "${dupId}" and "${session.primaryId}" now share ${session.email || "the same person"}`, "err");
    refreshState();
  };

  $("btn-merge").onclick = async () => {
    if (!session.dupId || !session.primaryId) { log("Create a duplicate first", "err"); return; }
    log(`POST /users/merge  merge "${session.dupId}" → keep "${session.primaryId}"`);
    try {
      const r = await fetch("/api/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-demo-passcode": $("merge-pass").value },
        body: JSON.stringify({ keep: session.primaryId, merge: session.dupId }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
      log(`Merge accepted by Braze: ${JSON.stringify(body)}`, "ok");
      // Point this device back at the surviving profile.
      session.id = session.primaryId;
      delete session.dupId;
      saveSession();
      identify({ id: session.primaryId });
      refreshState();
    } catch (e) {
      log(`Merge failed: ${e.message}`, "err");
    }
  };

  function resetVisitor() {
    localStorage.removeItem(SESSION_KEY);
    session = {};
    if (braze) braze.wipeData();
    log("Wiped Braze data on this device — reloading as a new anonymous visitor");
    setTimeout(() => location.reload(), 400);
  }
  $("btn-wipe").onclick = resetVisitor;

  // ---------- Panel ----------
  const panel = $("demo-panel");
  $("demo-toggle").onclick = () => panel.classList.toggle("open");
  $("demo-close").onclick = () => panel.classList.remove("open");

  // ---------- Boot ----------
  $("rates-date").textContent = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  renderRates();
  updateCalc();
  refreshState();
  initBraze();
  track("mortgage_page_viewed", { logged_in: !!session.id });
})();

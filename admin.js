
const ADMIN_EMAILS = [
  "olayemiseunpaul@gmail.com",
  "akeenloluh@gmail.com",
  "praisecentreintlministries@gmail.com"
];

const loginPanel = document.getElementById("loginPanel");
const dashboardPanel = document.getElementById("dashboardPanel");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const dashboardMessage = document.getElementById("dashboardMessage");
const body = document.getElementById("registrationsBody");

let registrations = [];

const money = n => "₦" + Number(n || 0).toLocaleString("en-NG");

function msg(el, text, ok = false) {
  el.textContent = text;
  el.className = ok ? "admin-success" : "admin-error";
}

function allowed(user) {
  return user?.email &&
    ADMIN_EMAILS.includes(user.email.toLowerCase());
}

// Check whether an administrator is already signed in
async function sessionCheck() {
  const { data: { session }, error } =
    await supabaseClient.auth.getSession();

  if (error) {
    msg(loginMessage, "Could not check login session.");
    return;
  }

  if (session && allowed(session.user)) {
    showDashboard(session.user);
    await loadRecords();
  } else if (session) {
    await supabaseClient.auth.signOut();
    msg(loginMessage, "This email is not authorised for administrator access.");
  }
}

// Display dashboard
function showDashboard(user) {
  loginPanel.classList.add("hidden");
  dashboardPanel.classList.remove("hidden");

  document.getElementById("adminIdentity").textContent =
    "Signed in as " + user.email;
}

// NEW ADMIN LOGIN: Uses Google Apps Script Gmail delivery
loginForm.addEventListener("submit", async e => {
  e.preventDefault();

  const email = document
    .getElementById("adminEmail")
    .value.trim()
    .toLowerCase();

  if (!ADMIN_EMAILS.includes(email)) {
    msg(loginMessage, "This email is not on the administrator list.");
    return;
  }

  const submitButton = loginForm.querySelector(
    'button[type="submit"], input[type="submit"]'
  );

  if (submitButton) submitButton.disabled = true;

  msg(loginMessage, "Requesting your secure login link...", true);

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "request-admin-login",
      {
        body: { email }
      }
    );

    if (error) {
      throw new Error(error.message || "Login request failed.");
    }

    if (!data || !data.success) {
      throw new Error(data?.message || "Could not send login link.");
    }

    msg(
      loginMessage,
      "Login link sent! Check your email inbox and Spam folder.",
      true
    );

  } catch (error) {
    console.error("Admin login error:", error);
    msg(
      loginMessage,
      error.message || "Could not send login link. Please try again."
    );
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

// Load registrations from Supabase
async function loadRecords() {
  body.innerHTML = '<tr><td colspan="9">Loading...</td></tr>';

  const { data, error } = await supabaseClient
    .from("registrations")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    body.innerHTML = "";
    msg(dashboardMessage, "Could not load registrations: " + error.message);
    return;
  }

  registrations = data || [];
  render();

  msg(
    dashboardMessage,
    registrations.length + " registration record(s) loaded.",
    true
  );
}

// Display registration records
function render() {
  const q = (
    document.getElementById("searchInput").value || ""
  ).toLowerCase();

  const filtered = registrations.filter(r =>
    [
      r.reference_code,
      r.full_name,
      r.phone,
      r.email
    ].some(v => String(v || "").toLowerCase().includes(q))
  );

  body.innerHTML = "";

  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="9">No matching registrations.</td></tr>';
    return;
  }

  for (const r of filtered) {
    const tr = document.createElement("tr");

    const cells = [
      r.reference_code || "—",
      r.full_name || "—",
      r.phone || "—",
      r.guest_count || 1,
      money(r.amount_due || (Number(r.guest_count || 1) * 5000)),
      r.payment_status || "Awaiting Verification",
      r.attendance_status || "Not Checked In"
    ];

    for (const value of cells) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    }

    const evidence = document.createElement("td");
    const ev = document.createElement("button");

    ev.className = "admin-btn";
    ev.textContent = "View receipt";
    ev.addEventListener("click", () => openEvidence(r));

    evidence.appendChild(ev);
    tr.appendChild(evidence);

    const actions = document.createElement("td");
    actions.className = "admin-actions";

    const approve = action("Approve", () => updatePayment(r, "Verified"));
    const reject = action("Reject", () => updatePayment(r, "Rejected"));
    const check = action("Check in", () => checkIn(r));

    actions.append(approve, reject, check);
    tr.appendChild(actions);

    body.appendChild(tr);
  }
}

// Create dashboard buttons
function action(label, fn) {
  const b = document.createElement("button");
  b.className = "admin-btn";
  b.textContent = label;
  b.addEventListener("click", fn);
  return b;
}

// Open payment evidence
async function openEvidence(r) {
  if (!r.payment_evidence_path) {
    msg(
      dashboardMessage,
      "No payment evidence path was saved for this registration."
    );
    return;
  }

  const { data, error } = await supabaseClient
    .storage
    .from("payment-evidence")
    .createSignedUrl(r.payment_evidence_path, 300);

  if (error) {
    msg(dashboardMessage, "Could not open receipt: " + error.message);
    return;
  }

  window.open(data.signedUrl, "_blank", "noopener");
}

// Approve or reject payment
async function updatePayment(r, status) {
  if (!confirm(`Set ${r.reference_code} payment to ${status}?`)) return;

  const { error } = await supabaseClient
    .from("registrations")
    .update({ payment_status: status })
    .eq("id", r.id);

  if (error) {
    msg(dashboardMessage, "Payment update failed: " + error.message);
    return;
  }

  msg(
    dashboardMessage,
    "Payment status updated in Supabase. Google Sheets synchronisation still needs the secure backend connection.",
    true
  );

  await loadRecords();
}

// Attendance check-in
async function checkIn(r) {
  const count = prompt(
    "How many of the " + (r.guest_count || 1) +
    " registered guest(s) are present?",
    String(r.guest_count || 1)
  );

  if (count === null) return;

  const n = Number(count);

  if (
    !Number.isInteger(n) ||
    n < 0 ||
    n > Number(r.guest_count || 1)
  ) {
    msg(dashboardMessage, "Enter a valid number of guests present.");
    return;
  }

  const { data: { user } } = await supabaseClient.auth.getUser();

  const { error } = await supabaseClient
    .from("registrations")
    .update({
      guests_present: n,
      attendance_status:
        n === 0
          ? "Not Checked In"
          : n === Number(r.guest_count || 1)
            ? "Fully Checked In"
            : "Partially Checked In",
      checked_in_at: new Date().toISOString(),
      checked_in_by: user.email
    })
    .eq("id", r.id);

  if (error) {
    msg(dashboardMessage, "Check-in failed: " + error.message);
    return;
  }

  msg(
    dashboardMessage,
    "Attendance updated in Supabase. Google Sheets synchronisation still needs the secure backend connection.",
    true
  );

  await loadRecords();
}

// Refresh registrations
document
  .getElementById("refreshButton")
  .addEventListener("click", loadRecords);

// Search registrations
document
  .getElementById("searchInput")
  .addEventListener("input", render);

// Sign out
document
  .getElementById("signOutButton")
  .addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    location.reload();
  });

// Monitor authentication changes
supabaseClient.auth.onAuthStateChange(async (_event, session) => {
  if (session && allowed(session.user)) {
    showDashboard(session.user);
    await loadRecords();
  }
});

// Start
sessionCheck();

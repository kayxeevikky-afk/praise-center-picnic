
const PRICE_PER_PERSON = 5000;
const MAX_GUESTS = 30;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const form = document.getElementById("registrationForm");
const guestCountInput = document.getElementById("guestCount");
const displayGuests = document.getElementById("displayGuests");
const totalAmount = document.getElementById("totalAmount");
const paymentEvidence = document.getElementById("paymentEvidence");
const formMessage = document.getElementById("formMessage");
const submitButton = form.querySelector('button[type="submit"]');

function updateTotal() {
  let guests = Number(guestCountInput.value);

  if (!Number.isInteger(guests) || guests < 1) guests = 1;
  if (guests > MAX_GUESTS) guests = MAX_GUESTS;

  displayGuests.textContent = guests;
  totalAmount.textContent = "₦" + (guests * PRICE_PER_PERSON).toLocaleString("en-NG");
}

guestCountInput.addEventListener("input", updateTotal);

function showMessage(message, success = false) {
  formMessage.textContent = message;
  formMessage.style.color = success ? "#16834a" : "#c0392b";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!window.supabaseClient) {
    showMessage("Connection error. Please refresh the page.");
    return;
  }

  if (!form.reportValidity()) return;

  const file = paymentEvidence.files[0];

  if (!file) {
    showMessage("Please upload your payment receipt.");
    return;
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf"
  ];

  if (!allowedTypes.includes(file.type)) {
    showMessage("Upload a JPG, PNG, WEBP or PDF receipt.");
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    showMessage("Your receipt must not exceed 5MB.");
    return;
  }

  const guests = Number(guestCountInput.value);

  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) {
    showMessage("Guest count must be between 1 and 30.");
    return;
  }

  const data = new FormData(form);

  // The file input has no name in the HTML,
  // so attach it using the name expected by the Edge Function.
  data.append("payment_evidence", file);

  // Convert companion names into newline-separated text.
  data.set(
    "companion_names",
    document.getElementById("companions").value
  );

  submitButton.disabled = true;
  submitButton.textContent = "Submitting registration...";
  showMessage("Please wait. Sending your registration securely...");

  try {
    const { data: result, error } =
      await window.supabaseClient.functions.invoke(
        "register-picnic-guest",
        { body: data }
      );

    if (error) {
      let message = "Registration failed. Please try again.";

      if (error.context) {
        try {
          const details = await error.context.json();
          if (details.error) message = details.error;
        } catch (_) {}
      }

      throw new Error(message);
    }

    if (!result || !result.success) {
      throw new Error(result?.error || "Registration was not completed.");
    }

    showMessage(
      "Registration received! Your reference is " +
      result.reference_code +
      ". Amount: ₦" +
      Number(result.amount_due).toLocaleString("en-NG") +
      ". Your payment is awaiting verification.",
      true
    );

    form.reset();
    guestCountInput.value = 1;
    updateTotal();

  } catch (error) {
    console.error("Registration error:", error);
    showMessage(error.message || "Something went wrong. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Submit Registration";
  }
});

updateTotal();

console.log("Praise Center registration form is ready.");


// Copy the official bank account number for easy payment.
const copyAccountButton = document.getElementById("copyAccountButton");
if (copyAccountButton) {
  copyAccountButton.addEventListener("click", async () => {
    const accountNumber = document.getElementById("bankAccountNumber").textContent.trim();
    const feedback = document.getElementById("copyAccountMessage");
    try {
      await navigator.clipboard.writeText(accountNumber);
      feedback.textContent = "Account number copied.";
    } catch (_) {
      feedback.textContent = "Please copy the account number: " + accountNumber;
    }
  });
}

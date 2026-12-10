import "../runtime.js";

// Base prices you want to receive (net of Paystack)
// Paystack Ghana fee = 1.95% → charge = net / (1 - 0.0195)
const MONTHLY_AMOUNT_PESEWAS = 1020;   // GHS 10.20  (you receive ~GHS 10.00)
const YEARLY_AMOUNT_PESEWAS  = 10199;  // GHS 101.99 (you receive ~GHS 100.00)
const PAYSTACK_PUBLIC_KEY    = "pk_live_d840cd5de76b748752770285dbdb00e940554827"; // ← replace with your key

function niGeneratePaymentRef() {
  // NPM-7f3a9491-c141-4425-9126-fb0ad099dab5 style
  const uuid = crypto.randomUUID();
  return `NPM-${uuid}`;
}

function niSubscriptionAllowed(profile) {
  if (!profile) return { allowed: false, status: "locked" };
  const now = new Date();

  if (
    profile.subscription_status === "trial" &&
    profile.trial_ends_at &&
    new Date(profile.trial_ends_at) > now
  ) {
    return { allowed: true, status: "trial", endsAt: profile.trial_ends_at };
  }

  if (
    profile.subscription_status === "active" &&
    profile.subscription_ends_at &&
    new Date(profile.subscription_ends_at) > now
  ) {
    return {
      allowed: true,
      status: "active",
      plan: profile.subscription_plan,
      endsAt: profile.subscription_ends_at,
    };
  }

  // Still waiting for webhook
  if (profile.subscription_status === "pending") {
    return { allowed: false, status: "pending" };
  }

  return { allowed: false, status: "locked" };
}

async function niRefreshSubscription() {
  if (!NI.state.niSupabase || !NI.state.niSession) return null;
  const { data, error } = await NI.state.niSupabase
    .from("invoice_profiles")
    .select("trial_ends_at,subscription_status,subscription_plan,subscription_ends_at,last_payment_ref")
    .eq("user_id", NI.state.niSession.id)
    .maybeSingle();
  if (error) {
    console.error(error);
    return null;
  }
  if (data && NI.state.niProfile) {
    Object.assign(NI.state.niProfile, data);
  }
  return data;
}

function niShowLockedScreen(info) {
  NI.niHide("landingScreen");
  NI.niHide("authScreen");
  NI.niHide("dashboardScreen");
  NI.niHide("invoiceApp");
  NI.niHide("editorBar");
  NI.niShow("subscriptionLockedScreen");
  document.body.classList.remove("ni-auth-mode", "ni-editor-mode");

  const statusEl = NI.$("subLockStatus");
  if (statusEl) {
    if (info?.status === "pending") {
      statusEl.textContent = "Payment submitted — waiting for confirmation…";
    } else {
      statusEl.textContent = "Your free trial has ended. Subscribe to continue.";
    }
  }
}

function niHideLockedScreen() {
  NI.niHide("subscriptionLockedScreen");
}

async function niCheckAccessAndRoute() {
  await NI.niRefreshSubscription();
  const access = NI.niSubscriptionAllowed(NI.state.niProfile);

  if (access.allowed) {
    NI.niHideLockedScreen();
    // continue normal flow – caller will open dashboard
    return true;
  }

  NI.niShowLockedScreen(access);
  return false;
}

function niLoadPaystackScript() {
  return new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve();
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v1/inline.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Paystack"));
    document.head.appendChild(s);
  });
}

async function niStartPaystackPayment(plan) {
  if (!NI.state.niSession) return;

  const amount = plan === "yearly" ? YEARLY_AMOUNT_PESEWAS : MONTHLY_AMOUNT_PESEWAS;
  const reference = NI.niGeneratePaymentRef();
  const email = NI.state.niSession.email;

  // Mark as pending so the UI can show a waiting state
  await NI.state.niSupabase
    .from("invoice_profiles")
    .update({
      last_payment_ref: reference,
      subscription_plan: plan,
      subscription_status: "pending",
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", NI.state.niSession.id);

  try {
    await NI.niLoadPaystackScript();
  } catch (e) {
    alert(e.message);
    return;
  }

  const handler = window.PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email,
    amount,
    currency: "GHS",
    ref: reference,
    metadata: {
      user_id: NI.state.niSession.id,
      plan,
      product: "nabeng_invoice_subscription",
    },
    callback: function (response) {
      // Paystack reports success on the client.
      // Activate the subscription immediately so the app unlocks even if
      // a server webhook is not configured yet.
      (async () => {
        try {
          NI.niMsg("subLockMsg", "Payment received. Unlocking your account…", "success");

          const endsAt = new Date();
          if (plan === "yearly") {
            endsAt.setFullYear(endsAt.getFullYear() + 1);
          } else {
            endsAt.setMonth(endsAt.getMonth() + 1);
          }

          const { error } = await NI.state.niSupabase
            .from("invoice_profiles")
            .update({
              subscription_status: "active",
              subscription_plan: plan,
              subscription_ends_at: endsAt.toISOString(),
              last_payment_ref: response?.reference || reference,
              updated_at: new Date().toISOString(),
            })
            .eq("user_id", NI.state.niSession.id);

          if (error) {
            console.error("Failed to activate subscription:", error);
            NI.niMsg(
              "subLockMsg",
              "Payment succeeded but unlocking failed. Please refresh or contact support with ref: " +
                (response?.reference || reference),
              "error"
            );
            return;
          }

          // Keep local profile in sync
          if (NI.state.niProfile) {
            Object.assign(NI.state.niProfile, {
              subscription_status: "active",
              subscription_plan: plan,
              subscription_ends_at: endsAt.toISOString(),
              last_payment_ref: response?.reference || reference,
            });
          }

          const ok = await NI.niCheckAccessAndRoute();
          if (ok) {
            await NI.niLoadUser(NI.state.niSession);
          } else {
            // Fallback poll in case RLS/cache delays the read
            let tries = 0;
            const poll = setInterval(async () => {
              tries++;
              const allowed = await NI.niCheckAccessAndRoute();
              if (allowed) {
                clearInterval(poll);
                await NI.niLoadUser(NI.state.niSession);
              } else if (tries >= 6) {
                clearInterval(poll);
                NI.niMsg(
                  "subLockMsg",
                  "Payment confirmed. Please refresh the page to unlock.",
                  "success"
                );
              }
            }, 1500);
          }
        } catch (e) {
          console.error(e);
          NI.niMsg(
            "subLockMsg",
            "Payment succeeded but an error occurred while unlocking. Please refresh.",
            "error"
          );
        }
      })();
    },
    onClose: function () {
      // User closed the popup – leave status as pending
    },
  });

  handler.openIframe();
}

Object.assign(NI, {
  niGeneratePaymentRef,
  niSubscriptionAllowed,
  niRefreshSubscription,
  niShowLockedScreen,
  niHideLockedScreen,
  niCheckAccessAndRoute,
  niLoadPaystackScript,
  niStartPaystackPayment,
});
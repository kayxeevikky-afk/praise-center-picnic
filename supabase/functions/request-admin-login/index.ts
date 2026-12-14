
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const ADMIN_EMAILS = [
  "olayemiseunpaul@gmail.com",
  "akeenloluh@gmail.com",
  "praisecentreintlministries@gmail.com"
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  if (req.method !== "POST") {
    return reply({ success: false, message: "Method not allowed." }, 405);
  }

  try {
    const { email } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!ADMIN_EMAILS.includes(normalizedEmail)) {
      return reply({
        success: false,
        message: "This email is not authorised."
      }, 403);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const scriptUrl = Deno.env.get("GOOGLE_APPS_SCRIPT_URL")!;
    const webhookSecret = Deno.env.get("PICNIC_WEBHOOK_SECRET")!;

    if (!supabaseUrl || !serviceKey || !scriptUrl || !webhookSecret) {
      throw new Error("A required server setting is missing.");
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    let result = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: normalizedEmail,
      options: {
        redirectTo: "https://praise-center-picnic.vercel.app/admin.html"
      }
    });

    // Create the authorised account if it does not exist yet.
    if (result.error && /user not found/i.test(result.error.message)) {
      const created = await admin.auth.admin.createUser({
        email: normalizedEmail,
        email_confirm: true
      });

      if (created.error && !/already been registered|already exists/i.test(created.error.message)) {
        throw created.error;
      }

      result = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: normalizedEmail,
        options: {
          redirectTo: "https://praise-center-picnic.vercel.app/admin.html"
        }
      });
    }

    if (result.error) throw result.error;

    const loginLink = result.data.properties?.action_link;

    if (!loginLink) {
      throw new Error("Supabase did not generate a login link.");
    }

    const delivery = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "admin_login",
        secret: webhookSecret,
        email: normalizedEmail,
        login_link: loginLink
      })
    });

    if (!delivery.ok) {
      throw new Error("Gmail delivery service could not be reached.");
    }

    const deliveryResult = await delivery.json();

    if (!deliveryResult.success) {
      throw new Error("Gmail could not send the login email.");
    }

    return reply({
      success: true,
      message: "Your administrator login link has been sent."
    });

  } catch (error) {
    console.error("Admin login request failed:", error);
    return reply({
      success: false,
      message: "Could not send the login link. Please try again."
    }, 500);
  }
});

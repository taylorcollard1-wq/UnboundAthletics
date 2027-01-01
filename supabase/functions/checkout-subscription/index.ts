import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@^22";

const allowedOrigins = new Set([
  "https://unboundathletics.it.com",
  "https://www.unboundathletics.it.com",
  "https://unboundathletics.floot.app",
  "https://taylorcollard1-wq.github.io"
]);

function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowed = allowedOrigins.has(origin);
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" }
  });
}
function secretKey() {
  const map = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (map) return JSON.parse(map).default as string;
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("Origin") || "";
    if (!allowedOrigins.has(origin)) return new Response("Origin not allowed.", { status: 403, headers: corsHeaders(req) });
    return new Response("ok", { headers: corsHeaders(req) });
  }
  if (req.method !== "POST") return reply(req, { error: "Method not allowed." }, 405);

  const stripeKey = Deno.env.get("STRIPE_LIVE_SECRET_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  const publishable = Deno.env.get("SUPABASE_ANON_KEY") ||
    (Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ? JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!).default : "");
  const service = secretKey();
  if (!stripeKey || !url || !publishable || !service) {
    return reply(req, { error: "Billing is not configured yet. Please try again later." }, 503);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const userClient = createClient(url, publishable, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return reply(req, { error: "Please sign in before choosing a membership." }, 401);

  let body: { plan_code?: string };
  try { body = await req.json(); } catch { return reply(req, { error: "Invalid request." }, 400); }
  const planCode = String(body.plan_code || "").trim();
  if (!/^[a-z0-9_-]{2,60}$/.test(planCode)) return reply(req, { error: "Choose a valid membership plan." }, 400);

  const admin = createClient(url, service);
  const { data: plans, error: planError } = await admin.rpc("get_checkout_plan", { p_plan_code: planCode });
  if (planError) {
    console.error("Checkout plan lookup failed:", planError);
    return reply(req, { error: "We couldn't load the membership plan." }, 500);
  }
  const plan = Array.isArray(plans) ? plans[0] : plans;
  if (!plan?.stripe_price_id) return reply(req, { error: "This membership is not available for checkout yet." }, 409);

  const stripe = new Stripe(stripeKey);
  try {
    const { data: existingCustomer, error: customerLookupError } = await admin.rpc("get_checkout_customer", { p_user_id: user.id });
    if (customerLookupError) throw customerLookupError;
    let customerId = existingCustomer as string | null;
    if (!customerId) {
      const customer = await stripe.customers.create(
        { email: user.email, metadata: { supabase_user_id: user.id } },
        { idempotencyKey: `unbound-customer-${user.id}` }
      );
      customerId = customer.id;
      const { error } = await admin.rpc("save_checkout_customer", { p_user_id: user.id, p_customer_id: customerId });
      if (error) throw error;
    }

    const base = "https://unboundathletics.it.com/";
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      client_reference_id: user.id,
      metadata: { supabase_user_id: user.id, plan_code: plan.plan_code },
      subscription_data: { metadata: { supabase_user_id: user.id, plan_code: plan.plan_code } },
      success_url: `${base}?billing=success&session_id={CHECKOUT_SESSION_ID}#membership`,
      cancel_url: `${base}?billing=cancelled#membership`
    }, { idempotencyKey: `unbound-checkout-${user.id}-${planCode}-${Math.floor(Date.now() / 60000)}` });
    return reply(req, { url: session.url });
  } catch (error) {
    console.error("Stripe checkout creation failed:", error);
    return reply(req, { error: "We couldn't start secure checkout. Please try again." }, 502);
  }
});

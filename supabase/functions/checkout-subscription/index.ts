import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@^22";
const cors = {"Access-Control-Allow-Origin":"https://taylorcollard1-wq.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
function secretKey(){const map=Deno.env.get("SUPABASE_SECRET_KEYS");if(map)return JSON.parse(map).default as string;return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const stripeKey=Deno.env.get("STRIPE_SECRET_KEY"),url=Deno.env.get("SUPABASE_URL");
 const publishable=Deno.env.get("SUPABASE_ANON_KEY")||(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")?JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!).default:"");
 const service=secretKey();
 if(!stripeKey||!url||!publishable||!service)return reply({error:"Billing is not configured yet. Please try again later."},503);
 const authHeader=req.headers.get("Authorization")||"";
 const userClient=createClient(url,publishable,{global:{headers:{Authorization:authHeader}}});
 const {data:{user},error:authError}=await userClient.auth.getUser();
 if(authError||!user)return reply({error:"Please sign in before choosing a membership."},401);
 let body:{plan_code?:string};try{body=await req.json()}catch{return reply({error:"Invalid request."},400)}
 const planCode=String(body.plan_code||"").trim();
 if(!/^[a-z0-9_-]{2,60}$/.test(planCode))return reply({error:"Choose a valid membership plan."},400);
 const admin=createClient(url,service);
 const {data:plan,error:planError}=await admin.schema("private").from("membership_plans").select("plan_code,stripe_price_id,is_active").eq("plan_code",planCode).eq("is_active",true).maybeSingle();
 if(planError)return reply({error:"We couldn't load the membership plan."},500);
 if(!plan?.stripe_price_id)return reply({error:"This membership is not available for checkout yet."},409);
 const stripe=new Stripe(stripeKey);
 const {data:existing}=await admin.schema("private").from("member_subscriptions").select("stripe_customer_id").eq("user_id",user.id).maybeSingle();
 let customerId=existing?.stripe_customer_id as string|null;
 try{
  if(!customerId){
   const customer=await stripe.customers.create({email:user.email,metadata:{supabase_user_id:user.id}},{idempotencyKey:`unbound-customer-${user.id}`});
   customerId=customer.id;
   const {error}=await admin.schema("private").from("member_subscriptions").upsert({user_id:user.id,stripe_customer_id:customerId,status:"free",updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(error)throw error;
  }
  const base="https://taylorcollard1-wq.github.io/UnboundAthletics/";
  const session=await stripe.checkout.sessions.create({
   mode:"subscription",customer:customerId,line_items:[{price:plan.stripe_price_id,quantity:1}],
   client_reference_id:user.id,metadata:{supabase_user_id:user.id,plan_code:plan.plan_code},
   subscription_data:{metadata:{supabase_user_id:user.id,plan_code:plan.plan_code}},
   success_url:`${base}?billing=success&session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${base}?billing=cancelled`
  },{idempotencyKey:`unbound-checkout-${user.id}-${planCode}-${Math.floor(Date.now()/60000)}`});
  return reply({url:session.url});
 }catch(error){console.error("Stripe checkout creation failed:",error);return reply({error:"We couldn't start secure checkout. Please try again."},502);}
});

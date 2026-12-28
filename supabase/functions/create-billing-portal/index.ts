import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@^22";
const cors={"Access-Control-Allow-Origin":"https://taylorcollard1-wq.github.io","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
function secretKey(){const map=Deno.env.get("SUPABASE_SECRET_KEYS");if(map)return JSON.parse(map).default as string;return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const stripeKey=Deno.env.get("STRIPE_SECRET_KEY"),url=Deno.env.get("SUPABASE_URL");
 const publishable=Deno.env.get("SUPABASE_ANON_KEY")||(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")?JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")!).default:"");
 const service=secretKey();
 if(!stripeKey||!url||!publishable||!service)return reply({error:"Billing is not configured yet."},503);
 const userClient=createClient(url,publishable,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
 const {data:{user},error:authError}=await userClient.auth.getUser();
 if(authError||!user)return reply({error:"Please sign in to manage your membership."},401);
 const admin=createClient(url,service);
 const {data:billing,error}=await admin.schema("private").from("member_subscriptions").select("stripe_customer_id").eq("user_id",user.id).maybeSingle();
 if(error)return reply({error:"We couldn't load your billing profile."},500);
 if(!billing?.stripe_customer_id)return reply({error:"No Stripe billing profile was found for this account."},404);
 try{
  const stripe=new Stripe(stripeKey);
  const session=await stripe.billingPortal.sessions.create({customer:billing.stripe_customer_id,return_url:"https://taylorcollard1-wq.github.io/UnboundAthletics/"},{idempotencyKey:`unbound-portal-${user.id}-${Math.floor(Date.now()/60000)}`});
  return reply({url:session.url});
 }catch(error){console.error("Stripe portal creation failed:",error);return reply({error:"We couldn't open billing management. Please try again."},502);}
});

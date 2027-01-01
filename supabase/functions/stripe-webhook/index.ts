import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "npm:stripe@^22";
function secretKey(){const map=Deno.env.get("SUPABASE_SECRET_KEYS");if(map)return JSON.parse(map).default as string;return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";}
function asId(v:unknown):string|null{if(typeof v==="string")return v;if(v&&typeof v==="object"&&"id" in v)return String((v as {id:unknown}).id);return null;}
function invoiceSubId(o:Record<string,unknown>):string|null{const direct=asId(o.subscription);if(direct)return direct;const parent=o.parent as Record<string,unknown>|undefined;const details=parent?.subscription_details as Record<string,unknown>|undefined;return asId(details?.subscription);}
Deno.serve(async(req)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const stripeKey=Deno.env.get("STRIPE_LIVE_SECRET_KEY"),signingSecret=Deno.env.get("STRIPE_WEBHOOK_SECRET"),url=Deno.env.get("SUPABASE_URL"),service=secretKey();
 if(!stripeKey||!signingSecret||!url||!service)return new Response("Billing webhook is not configured",{status:503});
 const signature=req.headers.get("Stripe-Signature");if(!signature)return new Response("Missing Stripe signature",{status:400});
 const raw=await req.text(),stripe=new Stripe(stripeKey);let event:Stripe.Event;
 try{event=await stripe.webhooks.constructEventAsync(raw,signature,signingSecret,undefined,Stripe.createSubtleCryptoProvider());}
 catch(error){console.error("Stripe signature verification failed:",error);return new Response("Invalid Stripe signature",{status:400});}
 const admin=createClient(url,service);
 const {data:seen,error:seenError}=await admin.rpc("has_stripe_webhook_event",{p_event_id:event.id});
 if(seenError){console.error("Webhook duplicate check failed:",seenError);return new Response("Webhook check failed",{status:500});}
 if(seen)return Response.json({received:true,duplicate:true});
 const obj=event.data.object as unknown as Record<string,unknown>;
 let subId:string|null=null;
 if(event.type==="checkout.session.completed")subId=asId(obj.subscription);
 else if(event.type.startsWith("customer.subscription."))subId=String(obj.id||"");
 else if(event.type==="invoice.paid"||event.type==="invoice.payment_failed")subId=invoiceSubId(obj);
 const supported=["checkout.session.completed","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed"].includes(event.type);
 if(supported&&subId){
  try{
   const sub=await stripe.subscriptions.retrieve(subId),customerId=asId(sub.customer);
   let userId=String(sub.metadata?.supabase_user_id||"");
   if(!userId&&customerId){const {data:m,error:memberLookupError}=await admin.rpc("get_webhook_member_id",{p_customer_id:customerId});if(memberLookupError)throw memberLookupError;userId=String(m||"");}
   if(!userId&&event.type==="checkout.session.completed")userId=String(obj.client_reference_id||(obj.metadata as Record<string,unknown>|undefined)?.supabase_user_id||"");
   if(!userId||!customerId)throw new Error("Could not match subscription to a member.");
   const priceId=sub.items.data[0]?.price?.id||null;
   const {data:planCodeFromPrice,error:planLookupError}=await admin.rpc("get_webhook_plan_code",{p_price_id:priceId});if(planLookupError)throw planLookupError;
   const planCode=String(sub.metadata?.plan_code||planCodeFromPrice||"paid"),status=sub.status;
   const paid=status==="active"||status==="trialing";
   const memberStatus=status==="active"||status==="trialing"?"active":status==="past_due"||status==="unpaid"?"past_due":status==="canceled"?"canceled":status==="incomplete_expired"?"expired":"inactive";
   const item=sub.items.data[0];
   const patch:Record<string,unknown>={
    user_id:userId,stripe_customer_id:customerId,stripe_subscription_id:sub.id,stripe_price_id:priceId,plan_code:planCode,status,
    current_period_start:item?.current_period_start?new Date(item.current_period_start*1000).toISOString():null,
    current_period_end:item?.current_period_end?new Date(item.current_period_end*1000).toISOString():null,
    cancel_at_period_end:sub.cancel_at_period_end,canceled_at:sub.canceled_at?new Date(sub.canceled_at*1000).toISOString():null,
    last_payment_failed_at:event.type==="invoice.payment_failed"?new Date().toISOString():event.type==="invoice.paid"?null:undefined
   };
   const {error:saveError}=await admin.rpc("sync_stripe_subscription",{p_patch:patch,p_paid:paid,p_access_status:memberStatus});
   if(saveError)throw saveError;
  }catch(error){console.error("Subscription sync failed:",error);return new Response("Subscription sync failed; Stripe should retry.",{status:500});}
 }
 const {error:ledgerError}=await admin.rpc("save_stripe_webhook_event",{p_event_id:event.id,p_event_type:event.type});
 if(ledgerError){console.error("Webhook ledger write failed:",ledgerError);return new Response("Could not record webhook event",{status:500});}
 return Response.json({received:true});
});

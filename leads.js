/* Dealmaker Orlando lead capture: every form with data-hs goes to HubSpot (portal 246447276).
   Only use field names that exist on the "Dealmaker Orlando - Website capture" form:
   firstname, lastname, email, phone, company, dmo_investor_type, dmo_source.
   HubSpot silently drops anything else, so deal details travel in dmo_source and the page name. */
(function(){
"use strict";
var ENDPOINT="https://api.hsforms.com/submissions/v3/integration/submit/246447276/0a3feaeb-881a-49ad-a1ee-7e5f35ad0753";
var CONTACT="Dealmakerorlandoreia@gmail.com";
/* dmo_sub = "1" once subscribed (also opens the latest issue on the home page); dmo_nl_closed = when the card was closed */

function send(values,opts){
  opts=opts||{};
  var fields=Object.keys(values).filter(function(k){return values[k];}).map(function(k){
    return {objectTypeId:"0-1",name:k,value:String(values[k])};});
  var body={fields:fields,
    context:{hutk:(document.cookie.match(/hubspotutk=([^;]+)/)||[])[1],pageUri:location.href,pageName:opts.pageName||document.title},
    legalConsentOptions:{consent:{consentToProcess:true,
      text:opts.consent||"I agree to let Dealmaker Orlando store and use my details to send meetup and newsletter emails.",
      communications:[{value:true,subscriptionTypeId:999,text:"I agree to receive Dealmaker Orlando emails."}]}}};
  var ctl=new AbortController(), t=setTimeout(function(){ctl.abort();},15000);
  return fetch(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:ctl.signal})
    .then(function(r){clearTimeout(t); if(!r.ok) throw new Error("HubSpot "+r.status);},
          function(e){clearTimeout(t); throw e;});
}

function say(form,text,bad){
  var p=form.querySelector(".lead-msg");
  if(!p){p=document.createElement("p");p.className="lead-msg";p.setAttribute("role","status");form.appendChild(p);}
  p.style.cssText="grid-column:1/-1;flex-basis:100%;margin:6px 0 0;font-size:15px;line-height:1.5;color:"+(bad?"#FF8A5C":"#22C493");
  p.textContent=text;
}
function failText(){return "That did not go through. Please try again, or email "+CONTACT+".";}

function put(k,v){try{localStorage.setItem(k,v);}catch(e){}}
function get(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function subscribed(){return get("dmo_sub")==="1";}

function bind(form){
  form.addEventListener("submit",function(e){
    e.preventDefault();
    var btn=form.querySelector("button[type=submit],button:not([type])"),label=btn.textContent,values={};
    form.querySelectorAll("input[name],select[name]").forEach(function(el){values[el.name]=el.value.trim();});
    btn.disabled=true;btn.textContent="Sending\u2026";
    if(form.querySelector(".lead-msg")) form.querySelector(".lead-msg").remove();
    send(values,{consent:form.dataset.consent}).then(function(){
      btn.textContent=form.dataset.ok||"Subscribed \u2713";
      form.querySelectorAll("input,select").forEach(function(el){el.disabled=true;});
      if(form.dataset.hs==="newsletter"||form.dataset.hs==="join"){
        put("dmo_sub","1");
        var s=document.getElementById("nlpop"), home=document.getElementById("dmo-issue");
        if(s&&(home||!s.contains(form))) s.remove();
        document.dispatchEvent(new Event("dmo:subscribed"));
      }
      if(form.dataset.hs==="newsletter") say(form,"You're on the list for the weekly brief.");
    },function(){btn.disabled=false;btn.textContent=label;say(form,failText(),true);});
  });
}
document.querySelectorAll("form[data-hs]").forEach(bind);

/* Small newsletter card, once the visitor has read a third of the page. Closing it hides it for 14 days. */
function popup(){
  if(subscribed()||Date.now()-Number(get("dmo_nl_closed")||0)<14*864e5) return;
  var css=document.createElement("style");
  css.textContent="#nlpop{position:fixed;right:20px;bottom:20px;z-index:60;width:min(380px,calc(100% - 24px));background:#1B1B1F;color:#F4F1EC;border:1px solid rgba(244,241,236,.2);border-radius:20px;padding:22px 22px 18px;box-shadow:0 24px 60px rgba(0,0,0,.6);font-family:Inter,system-ui,sans-serif}"+
  "#nlpop h2{font:700 20px/1.25 Poppins,system-ui,sans-serif;letter-spacing:-.01em;margin:0;padding-right:36px;color:#F4F1EC}"+
  "#nlpop p{font-size:14px;line-height:1.5;color:#A6A6AF;margin:8px 0 0}"+
  "#nlpop form{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;max-width:none}"+
  "#nlpop input[type=email]{flex:1 1 170px;width:auto;min-width:0;height:48px;padding:0 14px;font-size:16px;border-radius:12px;background:#0A0A0B;color:#F4F1EC;border:1px solid rgba(244,241,236,.2)}"+
  "#nlpop form button{min-height:48px;padding:0 20px;font-size:15px}"+
  "#nlpop .x{position:absolute;top:8px;right:8px;width:44px;height:44px;padding:0;background:none;border:0;color:#A6A6AF;font-size:24px;line-height:1;cursor:pointer}"+
  "#nlpop .x:hover{color:#F4F1EC}#nlpop .tiny{font-size:12px}"+
  "@media(max-width:620px){#nlpop{right:12px;bottom:12px;padding:16px 16px 12px}#nlpop h2{font-size:18px}}";
  function show(){
    if(subscribed()||document.getElementById("nlpop")) return;
    document.head.appendChild(css);
    var d=document.createElement("aside");d.id="nlpop";d.setAttribute("aria-label","Newsletter sign-up");
    d.innerHTML='<button type="button" class="x" aria-label="Close">&times;</button>'+
      '<h2>Get the Dealmaker Orlando newsletter</h2>'+
      '<p>The Weekly Brief: Orlando prices, rates, law changes and local deals. Free every week, five-minute read.</p>'+
      '<form data-hs="newsletter"><input type="hidden" name="dmo_source" value="Website newsletter card">'+
      '<input type="email" name="email" placeholder="you@email.com" aria-label="Email address" autocomplete="email" required>'+
      '<button type="submit">Subscribe free</button></form>'+
      '<p class="tiny">Unsubscribe anytime. Meeting sponsors and business members receive our contact list.</p>';
    d.querySelector(".x").addEventListener("click",function(){put("dmo_nl_closed",String(Date.now()));d.remove();});
    document.body.appendChild(d);bind(d.querySelector("form"));
  }
  function check(){
    var max=document.documentElement.scrollHeight-innerHeight;
    if(max>0&&scrollY/max>.33){removeEventListener("scroll",check);show();}
  }
  addEventListener("scroll",check,{passive:true});
}
if(document.body.hasAttribute("data-nl-card")) popup();

window.DMOLeads={send:send,failText:failText,contact:CONTACT};
})();

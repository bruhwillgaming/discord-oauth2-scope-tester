require("dotenv").config();
const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const session = require("express-session");
const { SCOPES, SCOPE_NAMES } = require("./scopes");
const { startBot } = require("./bot");
const required = ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET", "SESSION_SECRET"];
const missing = required.filter(key => !process.env[key]);
if (missing.length) { console.error(`Missing required environment variables: ${missing.join(", ")}`); process.exit(1); }
const app = express();
const PORT = Number(process.env.PORT || 3000);
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;
const REDIRECT_URI = process.env.DISCORD_REDIRECT_URI || `http://localhost:${PORT}/oauth/callback`;
const API = "https://discord.com/api/v10";
app.set("trust proxy", 1);
app.use(express.json());
app.use(session({ name:"scope_tester.sid", secret:process.env.SESSION_SECRET, resave:false, saveUninitialized:false,
  cookie:{ httpOnly:true, sameSite:"lax", secure:process.env.NODE_ENV==="production", maxAge:60*60*1000 } }));
app.use(express.static(path.join(__dirname,"public")));
function randomState(){ return crypto.randomBytes(24).toString("hex"); }
function selectedScopes(raw){
  const values=String(raw||"").split(/[\\s,]+/).filter(Boolean), unique=[...new Set(values)];
  if(!unique.length) throw new Error("Select at least one scope.");
  const invalid=unique.filter(scope=>!SCOPE_NAMES.has(scope));
  if(invalid.length) throw new Error(`Unsupported or excluded scope(s): ${invalid.join(", ")}`);
  return unique;
}
async function discordFetch(url,accessToken){
  const response=await fetch(url,{headers:{Authorization:`Bearer ${accessToken}`}});
  const body=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(body.message||`Discord API returned HTTP ${response.status}`);
  return body;
}
app.get("/health",(_req,res)=>res.json({ok:true}));
app.get("/api/scopes",(_req,res)=>res.json({scopes:SCOPES}));
app.get("/oauth/authorize",(req,res)=>{
  let scopes; try{scopes=selectedScopes(req.query.scopes);}catch(error){return res.status(400).send(error.message);}
  const state=randomState(); req.session.oauthState=state; req.session.requestedScopes=scopes;
  const params=new URLSearchParams({client_id:CLIENT_ID,redirect_uri:REDIRECT_URI,response_type:"code",scope:scopes.join(" "),state});
  res.redirect(`https://discord.com/oauth2/authorize?${params.toString()}`);
});
app.get("/oauth/callback",async(req,res)=>{
  const {code,state,error}=req.query;
  if(error)return res.redirect(`/?oauth_error=${encodeURIComponent(String(error))}`);
  if(!code||!state||!req.session.oauthState||!crypto.timingSafeEqual(Buffer.from(String(state)),Buffer.from(req.session.oauthState)))
    return res.status(400).send("Invalid or expired OAuth2 state. Return to the dashboard and try again.");
  delete req.session.oauthState;
  try{
    const tokenResponse=await fetch(`${API}/oauth2/token`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({client_id:CLIENT_ID,client_secret:CLIENT_SECRET,grant_type:"authorization_code",code:String(code),redirect_uri:REDIRECT_URI})});
    const tokenData=await tokenResponse.json();
    if(!tokenResponse.ok)throw new Error(tokenData.error_description||tokenData.error||"Token exchange failed");
    req.session.oauth={accessToken:tokenData.access_token,refreshToken:tokenData.refresh_token,
      expiresAt:Date.now()+Number(tokenData.expires_in||0)*1000,scope:tokenData.scope||"",tokenType:tokenData.token_type||"Bearer",
      requestedScopes:req.session.requestedScopes||[]};
    delete req.session.requestedScopes; res.redirect("/");
  }catch(err){console.error("[oauth] callback failed:",err.message);res.redirect(`/?oauth_error=${encodeURIComponent(err.message)}`);}
});
app.get("/api/session",async(req,res)=>{
  if(!req.session.oauth)return res.json({connected:false});
  const oauth=req.session.oauth;
  try{
    const user=await discordFetch(`${API}/users/@me`,oauth.accessToken);
    res.json({connected:true,user:{id:user.id,username:user.global_name||user.username,
      avatar:user.avatar?`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96`:null},
      grantedScopes:oauth.scope.split(" ").filter(Boolean),requestedScopes:oauth.requestedScopes,expiresAt:oauth.expiresAt});
  }catch(err){res.status(401).json({connected:false,error:err.message});}
});
app.post("/api/test/:scope",async(req,res)=>{
  const scope=req.params.scope;
  if(!SCOPE_NAMES.has(scope))return res.status(400).json({error:"Scope is not in the tester allowlist."});
  if(!req.session.oauth)return res.status(401).json({error:"Authorize first."});
  const granted=req.session.oauth.scope.split(" ").filter(Boolean);
  if(!granted.includes(scope))return res.status(403).json({error:`The current token was not granted ${scope}. Re-authorize with that scope.`});
  const token=req.session.oauth.accessToken;
  const checks={
    identify:async()=>({endpoint:"/users/@me",result:await discordFetch(`${API}/users/@me`,token)}),
    email:async()=>{const user=await discordFetch(`${API}/users/@me`,token);return{endpoint:"/users/@me",result:{email:user.email||null,verified:user.verified??null}};},
    guilds:async()=>({endpoint:"/users/@me/guilds",result:await discordFetch(`${API}/users/@me/guilds?limit=100`,token)}),
    connections:async()=>({endpoint:"/users/@me/connections",result:await discordFetch(`${API}/users/@me/connections`,token)}),
    "applications.entitlements":async()=>({endpoint:"/users/@me/applications/{application.id}/entitlements",result:"Scope granted. Endpoint requires an application context; no user-specific entitlement query is run here."})
  };
  try{
    if(checks[scope])return res.json({ok:true,scope,...await checks[scope]()});
    res.json({ok:true,scope,result:"Discord granted this scope to the OAuth2 token. This tester does not perform state-changing actions or restricted/local-RPC operations.",
      note:"Authorization proves scope grant, not that the application is approved for every associated API capability."});
  }catch(err){res.status(400).json({ok:false,scope,error:err.message});}
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
startBot(process.env.DISCORD_BOT_TOKEN,CLIENT_ID);
app.listen(PORT,()=>{console.log(`OAuth2 dashboard listening on port ${PORT}`);console.log(`OAuth2 redirect URI: ${REDIRECT_URI}`);});

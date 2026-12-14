
const SUPABASE_URL = "https://jcoyqvqwmrueorwbetjx.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_SyZqM8CDp8gOsPkK_DiyNQ_VUPIYdvs";

if (!window.supabase) {
  throw new Error("Supabase library failed to load.");
}

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase connection initialized.");


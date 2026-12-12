// ===== NASTAVENIA – kontakty, formulár, meranie. Zvyšok kódu sa nemusí meniť. =====
var CONFIG = {
  contact: { whatsapp: '421902404722' },
  lead: {
    // Leady idú do rovnakého systému ako jankaras.valyra.sk (Supabase coaching_leads, notifikácia, CAPI, follow-up).
    endpoint: 'https://ztuudcgmzbkkbldnkqay.supabase.co/functions/v1/coachingLead',
    // Formulár „Kam ti pošlem jedálniček?“ (funkcia jedalnicekLead pošle jedálniček e-mailom).
    menuEndpoint: 'https://ztuudcgmzbkkbldnkqay.supabase.co/functions/v1/jedalnicekLead',
    calLink: 'jan-karas-kdm2il/30min',
    // Zdroj podľa toho, kto kalkulačku vyplnil (v coachingLead riadi vekový limit a rod v e-mailoch).
    sourceWoman: 'formio-kalkulacka',
    sourceWoman40: 'landing-po40',
    sourceMan: 'landing-otcovia'
  },
  tracking: {
    // Hlavný pixel: "formio najlepsi lead magnet" – sleduje ho FB kampaň "formio". Nemeniť!
    metaPixelId: '2221207801987418',
    // Sekundárny pixel: "Valyra Pixel" – dostáva rovnaké eventy navyše.
    metaPixelId2: '1529505581872759',
    clarityId: 'x6v4tcfaa7'
  },
  // Len na týchto adresách sa meria a odosielajú leady. Všade inde (localhost, náhľady na Verceli)
  // beží testovací režim: formulár prejde, ale nič sa neodošle.
  liveHosts: ['kalkulacka.valyra.sk', 'formio-ecru.vercel.app']
};
var IS_LIVE = CONFIG.liveHosts.indexOf(location.hostname) !== -1;

// Pixel a Clarity bežia hneď (rozhodnutie Jána, 11/2026). Serverové CAPI ide len so súhlasom vo formulári.
if (IS_LIVE) {
  (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", CONFIG.tracking.clarityId);
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', CONFIG.tracking.metaPixelId);
  if (CONFIG.tracking.metaPixelId2) fbq('init', CONFIG.tracking.metaPixelId2);
  fbq('track', 'PageView');
}
window.__events = []; // v testovacom režime sa dá pozrieť, čo by sa odoslalo
// Štandardné Meta eventy. opts = { eventID } kvôli deduplikácii s Conversions API.
function trackEvent(name, params, opts) {
  window.__events.push([name, params || {}, opts || {}]);
  try { if (typeof fbq === 'function') fbq('track', name, params || {}, opts || {}); } catch (e) {}
  clarityEvent(name);
}
function trackCustom(name, params) {
  window.__events.push([name, params || {}]);
  try { if (typeof fbq === 'function') fbq('trackCustom', name, params || {}); } catch (e) {}
  clarityEvent(name);
}
function clarityEvent(name) { try { if (typeof clarity === 'function') clarity('event', name); } catch (e) {} }

if ('serviceWorker' in navigator && IS_LIVE) navigator.serviceWorker.register('/sw.js').catch(function () {});

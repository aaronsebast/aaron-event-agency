/* AARON · Riga venue directory and venue booking requests.
   window.VENUES (and module.exports for tests).

   Two kinds of entries, always labelled on screen:
   - "listed": real places in and around Riga. Name, type, area and (where a public page states
     them) address, website and capacity come from public tourism listings (latvia.travel,
     liveriga.com, estrade.riga.lv) as read on 2 Dec 2026. Rent is NOT public, so every rate is an
     AARON estimate for planning only, and we never invent a person's name, phone or email for
     a real business. Booking requests for these are never emailed to the venue in the demo.
   - "sample": made-up venues with made-up rates and example.com contacts, so the full
     booking flow can be shown end to end. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api; else root.VENUES = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const TYPES = { club: "Club", bar: "Bar", pub: "Pub", hall: "Event hall", outdoor: "Outdoor", arena: "Arena" };
  const SRC = { lt: "latvia.travel", lr: "liveriga.com", es: "estrade.riga.lv", en: "europenightlife.com" };

  // [id, name, type, area, address, website, capacity, note, source]
  const LISTED = [
    ["hanzas-perons", "Hanzas Perons", "hall", "Skanste", "Hanzas iela 16A", "hanzasperons.lv", 2100, "Converted railway platform building. Big hall: 2,100 standing or 1,200 seated.", "lt"],
    ["palladium", "Palladium Riga", "hall", "Centre", "Marijas iela 21", "", 2400, "Concert hall in the centre, popular with touring acts.", "lr"],
    ["xiaomi-arena", "Xiaomi Arena", "arena", "Skanste", "Skanstes iela 21", "xiaomi-arena.com", 13486, "Riga's largest indoor arena. Concerts, sport and shows.", "lt"],
    ["atta", "ATTA Centre", "hall", "Riga", "", "attacentre.com", 3500, "Multifunctional venue for concerts, exhibitions and conferences. 11,500 m².", "lt"],
    ["kipsala", "Ķīpsala International Exhibition Centre", "hall", "Ķīpsala", "Ķīpsalas iela 8", "rigaexpo.lv", 6500, "Exhibition halls of 9,200 m² and 5,700 m²; largest hall up to 6,500.", "lt"],
    ["h2o6", "H2O 6 Quarter", "hall", "Riga", "", "", 1200, "Creative quarter with several buildings, from 15 to 1,200 guests.", "lt"],
    ["radisson-latvija", "Radisson Blu Latvija Conference Centre", "hall", "Centre", "Elizabetes iela 55", "", 1000, "16 rooms; the largest takes up to 1,000.", "lt"],
    ["skyline", "Skyline Bar", "bar", "Centre", "Elizabetes iela 55 (26th floor)", "", 150, "Panorama cocktail bar on the 26th floor of the Radisson Blu Latvija.", "lt"],
    ["mezaparks-estrade", "Mežaparks Great Bandstand", "outdoor", "Mežaparks", "Lūcijas Garūtas aleja 8", "estrade.riga.lv", 50000, "The Song Festival stage: 30,557 seated or up to 50,000 standing.", "es"],
    ["mezaparks-green", "Mežaparks Green Theatre", "outdoor", "Mežaparks", "Lūcijas Garūtas aleja 8", "estrade.riga.lv", 3000, "Open-air green theatre on the Mežaparks stage grounds (13,989 m²).", "es"],
    ["kalnciema", "Kalnciema Quarter", "outdoor", "Pārdaugava", "Kalnciema iela 35", "", 1500, "Restored wooden courtyard quarter, known for weekend markets and summer concerts.", "lr"],
    ["wondersala", "WONDERSALA", "outdoor", "Andrejsala", "", "", 1500, "Summer concert venue on the Andrejsala waterfront.", "lt"],
    ["kanepes", "Kaņepes Kultūras centrs", "club", "Centre", "Skolas iela 15", "", 400, "Culture centre with a garden: parties, gigs and talks.", "en"],
    ["coyote-fly", "Coyote Fly", "club", "Centre", "near Vērmanes dārzs", "", 600, "Long-running nightclub next to Vērmanes garden.", "lr"],
    ["studio-69", "Studio 69", "club", "Centre", "", "", 800, "Multi-room club complex in the city centre.", "en"],
    ["one-one", "ONE ONE", "club", "Avotu", "", "", 500, "Techno and house club in an industrial building.", "lt"],
    ["puce", "Pūce Klubs Naktī", "club", "Old Town", "", "", 300, "Old Town night club.", "lt"],
    ["aqua-luna", "Aqua Luna", "club", "Andrejsala", "", "", 500, "Riverside club and restaurant.", "en"],
    ["depo", "Depo", "club", "Old Town", "", "", 250, "Alternative concerts and late nights.", "lt"],
    ["ala", "Folkklubs ALA Pagrabs", "pub", "Old Town", "Peldu iela 19", "", 300, "Basement tavern with Latvian folk music nights and a long beer list.", "en"],
    ["paddy", "Paddy Riga", "pub", "Old Town", "", "", 150, "Irish pub in the Old Town.", "lt"],
    ["miezis", "Miezis & Kompānija", "pub", "Old Town", "", "", 100, "Craft beer pub.", "lt"],
    ["labietis", "Labietis", "pub", "Briāna Quarter", "", "", 120, "Craft brewery bar in the Briāna Quarter.", "lt"],
    ["rock-cafe", "Rock Cafe Riga", "pub", "Old Town", "", "", 400, "Multi-floor rock bar with karaoke.", "en"],
    ["tallinas", "Tallinas Street Quarter", "outdoor", "Centre", "Tallinas iela 10", "", 800, "Courtyard of bars, street food, concerts and karaoke.", "en"],
    ["bbars", "Bbars", "bar", "Old Town", "", "bbars.lv", 120, "Cocktail bar in the Old Town.", "lt"],
    ["suk", "Sapņi un Kokteiļi", "bar", "Centre", "", "suk.lv", 80, "Cocktail bar in the city centre.", "lt"],
    ["gimlet", "Gimlet Nordic Cocktail Bar", "bar", "Centre", "", "", 90, "Nordic-style cocktail bar.", "lt"],
    ["herbary", "Herbary rooftop bar", "bar", "Centre", "", "", 150, "Rooftop bar in the city centre.", "lt"],
    ["bruzis", "Brūzis Manufaktūra", "hall", "Jugla", "", "", 600, "Brewery and event space in a former factory.", "lt"],
    ["dzintari", "Dzintari Concert Hall", "outdoor", "Jūrmala (25 min from Riga)", "", "dzintarukoncertzale.lv", 2100, "Seaside concert hall; Great Hall about 2,100.", "lt"],
  ];

  // [id, name, type, area, address, capacity, rate, contact, note]
  const SAMPLE = [
    ["neon-dock", "Neon Dock (sample)", "club", "Andrejsala", "Sample address, Andrejsala", 450, 1800, "Linda Ozola", "A made-up warehouse club by the river with an LED ceiling."],
    ["velvet-room", "The Velvet Room (sample)", "bar", "Old Town", "Sample address, Old Town", 120, 650, "Mārtiņš Bērziņš", "A made-up cocktail lounge with a small stage."],
    ["amber-tap", "Amber Tap House (sample)", "pub", "Centre", "Sample address, Centre", 180, 500, "Ieva Kalniņa", "A made-up pub with a back room for live bands."],
    ["daugava-deck", "Daugava Deck (sample)", "outdoor", "Ķīpsala", "Sample address, Ķīpsala", 1200, 3200, "Roberts Liepiņš", "A made-up riverside terrace for summer open-airs."],
    ["prism-hall", "Prism Hall (sample)", "hall", "Skanste", "Sample address, Skanste", 900, 2900, "Anna Vītola", "A made-up black-box hall with full sound and light."],
    ["birch-garden", "Birch Garden (sample)", "outdoor", "Mežaparks", "Sample address, Mežaparks", 600, 1500, "Kārlis Zariņš", "A made-up garden with a covered stage."],
    ["static-basement", "Static Basement (sample)", "club", "Centre", "Sample address, Centre", 250, 900, "Elza Krūmiņa", "A made-up techno basement, open till 06:00."],
    ["old-mill", "Old Mill Pub (sample)", "pub", "Āgenskalns", "Sample address, Āgenskalns", 90, 350, "Jānis Ozols", "A made-up neighbourhood pub that hosts quiz and acoustic nights."],
  ];

  // capacities stated on a public listing; every other capacity is our rough estimate
  const CAP_PUBLIC = new Set(["hanzas-perons", "xiaomi-arena", "atta", "kipsala", "h2o6", "radisson-latvija", "mezaparks-estrade", "dzintari"]);

  /* planning estimate for an evening's hire, by type and size; deterministic so it doesn't jump around */
  const BASE = { club: 900, bar: 450, pub: 350, hall: 1800, outdoor: 1500, arena: 25000 };
  function estimate(type, cap, id) {
    let h = 0; for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
    const v = BASE[type] + Math.sqrt(cap) * ({ arena: 120, outdoor: 40, hall: 45 }[type] || 32);
    const k = .9 + (h % 25) / 100;
    const lo = Math.round(v * k / 50) * 50, hi = Math.round(v * k * 1.45 / 50) * 50;
    return [lo, hi];
  }

  const list = [
    ...LISTED.map(([id, name, type, area, address, website, capacity, note, src]) => {
      const [lo, hi] = estimate(type, capacity, id);
      return { id, name, type, area, address, website, capacity, capSource: CAP_PUBLIC.has(id) ? "public listing" : "AARON estimate", note, kind: "listed", source: SRC[src], rate: { lo, hi, basis: "estimate" }, contact: { person: "", email: "", phone: "", how: website ? "Booking via " + website : "Booking contact from the venue's own website or social page" } };
    }),
    ...SAMPLE.map(([id, name, type, area, address, capacity, rate, person, note]) => ({ id, name, type, area, address, website: "", capacity, note, kind: "sample", source: "sample data",
      rate: { lo: rate, hi: Math.round(rate * 1.3 / 50) * 50, basis: "sample" }, capSource: "sample", contact: { person, email: "bookings@" + id + ".example.com", phone: "", how: "Sample contact" } })),
  ];

  const byId = id => list.find(v => v.id === id) || null;
  function search({ q = "", type = "", minCap = 0, maxRate = 0, kind = "" } = {}) {
    const s = String(q).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return list.filter(v => (!type || v.type === type) && (!kind || v.kind === kind) && v.capacity >= (Number(minCap) || 0) && (!maxRate || v.rate.lo <= maxRate)
      && (!s || [v.name, v.area, v.address, TYPES[v.type], v.note].join(" ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(s)));
  }
  const rateText = v => "€" + v.rate.lo.toLocaleString("en-US") + "–" + v.rate.hi.toLocaleString("en-US");
  const rateLabel = v => v.rate.basis === "sample" ? "sample rate" : v.rate.basis === "owner" ? "rate set by AARON" : "AARON estimate · confirm with venue";

  /* The owner can add, edit and hide venues (Owner console → Venues). Those changes are kept as
     overrides on top of the list above, so the original sourced data is never lost:
     { added: [venue], removed: [id], edits: { id: {field: value} } }. The list is updated in place,
     so every page that holds VENUES.list sees the change. */
  const ORIGINAL = list.slice();
  const num = (v, d) => { const n = Number(v); return isFinite(n) && n > 0 ? Math.round(n) : d; };
  function shape(a, base) {
    base = base || { kind: "owner", source: "AARON (owner)", capSource: "set by AARON", rate: { lo: 0, hi: 0, basis: "owner" }, contact: { person: "", email: "", phone: "", how: "" }, website: "", note: "" };
    const lo = num(a.rateLo, base.rate.lo), hi = Math.max(lo, num(a.rateHi, base.rate.hi || lo));
    const rateSet = a.rateLo != null || a.rateHi != null;
    return Object.assign({}, base, {
      id: a.id || base.id, name: String(a.name || base.name || "Venue").slice(0, 80), type: TYPES[a.type] ? a.type : (base.type || "hall"),
      area: String(a.area ?? base.area ?? "").slice(0, 60), address: String(a.address ?? base.address ?? "").slice(0, 120), website: String(a.website ?? base.website ?? "").slice(0, 120),
      capacity: num(a.capacity, base.capacity || 100), note: String(a.note ?? base.note ?? "").slice(0, 400),
      capSource: a.capacity != null && base.kind !== "owner" ? "set by AARON" : base.capSource,
      rate: rateSet ? { lo, hi, basis: "owner" } : base.rate,
      contact: Object.assign({}, base.contact, a.email != null ? { email: String(a.email).slice(0, 120), how: a.email ? "Booking requests go to " + a.email : base.contact.how } : {}),
      ownerEdited: !!base.id });
  }
  function applyOverrides(o) {
    o = o || {}; const removed = new Set(o.removed || []), edits = o.edits || {};
    const out = ORIGINAL.filter(v => !removed.has(v.id)).map(v => edits[v.id] ? shape(edits[v.id], v) : v);
    (o.added || []).forEach(a => { if (a && a.id && !removed.has(a.id)) out.push(shape(edits[a.id] ? Object.assign({}, a, edits[a.id]) : a)); });
    list.length = 0; out.forEach(v => list.push(v));
    return list;
  }
  try { if (typeof localStorage !== "undefined") applyOverrides((JSON.parse(localStorage.getItem("aaron-site") || "{}") || {}).venues); } catch (e) {}

  /* ---------- booking request text (template; the AI version uses this as its fallback) ---------- */
  function bookingDraft(ws, v, links) {
    const E = ws.event.event, c = ws.customer, plan = ws.plan;
    const nice = iso => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    const greet = v.contact.person ? "Dear " + v.contact.person.split(" ")[0] : "Hello " + v.name.replace(/ \(sample\)$/, "") + " team";
    return {
      subject: `Booking request: ${E.name} on ${nice(E.date)}`,
      body: `${greet},\n\nI'm writing from AARON, an event production agency in Riga, on behalf of ${c.name}${c.company ? " (" + c.company + ")" : ""}.\n\nWe would like to book ${v.name.replace(/ \(sample\)$/, "")} for ${E.name}:\n- Date: ${nice(E.date)}\n- Doors ${E.doors}, music until ${(ws.event.venue || {}).music_end || E.curfew}, out by ${E.curfew}\n- Expected guests: up to ${Math.min(E.capacity, v.capacity)}\n- Type of event: ${E.genre || "live event"}${E.tagline ? " – " + E.tagline : ""}\n- Budget for venue hire: about €${Number(((ws.event.budget || {}).costs || []).find(x => /venue/i.test(x[0]))?.[1] || v.rate.lo).toLocaleString("en-US")}\n\nCould you confirm whether the date is free and send your terms? You can answer with one click:\nApprove: ${links.approve}\nDecline: ${links.decline}\n\nOr simply reply to this email.\n\nKind regards,\nAARON Event Producer\non behalf of ${c.name}`,
    };
  }

  return { TYPES, list, base: ORIGINAL, byId, search, estimate, rateText, rateLabel, bookingDraft, applyOverrides };
});

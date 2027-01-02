// Server-rendered individual listing page.
// Returns a complete HTML document (real title/meta description/canonical/
// OG tags + visible content) so search engines see real content on the
// first response, not a JS-filled shell. Routed here via netlify.toml for
// /accommodation/:slug — works identically for a direct visit, a shared
// link, or a page refresh, since the redirect applies at every request.
const { getAllListings, toPublicListing, isPubliclyVisible } = require("./_lib/accommodation-store");
const { verifyToken } = require("./_lib/accommodation-security");
const { slugify } = require("./accommodation-listings");
const { DISTRICTS } = require("./_lib/istanbul-districts");
const { photoPath } = require("./_lib/cover");

const SITE = "https://mataristtravel.com";
const WHATSAPP = "905451218167";

// Maps a district's URL slug ("sisli") back to its real display name
// ("Şişli") — built once from the fixed official district list, so every
// district gets its own indexable /accommodation/:slug landing page (see
// renderDistrictPage below) through the exact same route a listing uses.
const DISTRICT_BY_SLUG = Object.fromEntries(DISTRICTS.map((d) => [slugify(d), d]));

const LABELS = {
  en: { back: "All Roomist listings", rented: "Rented — currently unavailable", contact: "Ask about this room on WhatsApp", district: "District", type: "Room type", rent: "Monthly rent", deposit: "Deposit", bills: "Bills", furnishing: "Furnishing", gender: "Preference", transport: "Nearby transport", rules: "Rules", video: "Video", watchVideo: "Watch video", notFound: "This listing is no longer available.", gone: "This listing has been removed.", googleMaps: "Open in Google Maps", goodChoice: "Excellent choice! 🚀 Message us on WhatsApp to book it." },
  ar: { back: "كل إعلانات Roomist", rented: "مؤجرة حالياً — غير متاحة", contact: "اسأل عن هذه الغرفة عبر واتساب", district: "المنطقة", type: "نوع الغرفة", rent: "الإيجار الشهري", deposit: "التأمين", bills: "الفواتير", furnishing: "التأثيث", gender: "التفضيل", transport: "وسائل النقل القريبة", rules: "الشروط", video: "فيديو", watchVideo: "شاهد الفيديو", notFound: "هذا السكن غير متاح حالياً.", gone: "تم حذف هذا السكن.", googleMaps: "افتح في خرائط جوجل", goodChoice: "اختيار ممتاز! 🚀 راسلنا على واتساب عشان تحجزها." },
  tr: { back: "Tüm Roomist ilanları", rented: "Kiralandı — şu anda uygun değil", contact: "Bu oda hakkında WhatsApp'tan sorun", district: "Semt", type: "Oda tipi", rent: "Aylık kira", deposit: "Depozito", bills: "Faturalar", furnishing: "Eşya durumu", gender: "Tercih", transport: "Yakın ulaşım", rules: "Kurallar", video: "Video", watchVideo: "Videoyu izle", notFound: "Bu ilan artık mevcut değil.", gone: "Bu ilan kaldırıldı.", googleMaps: "Google Haritalar'da aç", goodChoice: "Mükemmel seçim! 🚀 Rezervasyon için WhatsApp'tan yazın." },
};

const ROOM_TYPE_LABEL = { single: "Single room", double: "Double room", shared: "Shared room", apartment: "Entire apartment" };

const RELATED_LABELS = {
  en: { sameBuilding: "Other rooms in this building", nearby: "Similar listings nearby" },
  ar: { sameBuilding: "غرف تانية في نفس المبنى", nearby: "إعلانات مشابهة قريبة منك" },
  tr: { sameBuilding: "Aynı binadaki diğer odalar", nearby: "Yakındaki benzer ilanlar" },
};

// Great-circle distance in km — used only to rank "nearby" suggestions
// when both listings have a map pin; listings without coordinates just
// fall back to district-only matching further down.
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Splits the rest of the catalog into (a) other rooms sharing this
// listing's buildingId — the "same house, different room" case — and
// (b) a short "similar nearby" list, scored by same-district first and
// map-pin proximity second so it still surfaces something sensible for
// listings that only have a district and no exact pin.
//
// Gender policy is a hard filter first: a girls' listing's "similar
// nearby" must not surface boys' rooms and vice versa (mixed stays its
// own bucket too). Only fall back to ignoring gender if the catalog has
// literally nothing else matching anywhere — showing something imperfect
// beats showing nothing.
function findRelatedListings(pub, allListings) {
  const candidates = allListings
    .filter((l) => l.id !== pub.id && isPubliclyVisible(l))
    .map(toPublicListing);

  const sameBuilding = pub.buildingId
    ? candidates.filter((c) => c.buildingId && c.buildingId === pub.buildingId)
    : [];
  const usedIds = new Set(sameBuilding.map((c) => c.id));
  const rest = candidates.filter((c) => !usedIds.has(c.id));

  const pubTheme = genderTheme(pub.genderPolicy);
  const sameGenderPool = pub.genderPolicy ? rest.filter((c) => genderTheme(c.genderPolicy) === pubTheme) : rest;
  const pool = sameGenderPool.length ? sameGenderPool : rest;

  const hasPin = typeof pub.lat === "number" && typeof pub.lng === "number";
  const distanceTo = (c) =>
    hasPin && typeof c.lat === "number" && typeof c.lng === "number" ? haversineKm(pub.lat, pub.lng, c.lat, c.lng) : Infinity;

  let related = pool
    .map((c) => {
      let score = 0;
      if (c.district && c.district === pub.district) score += 100;
      if (hasPin && typeof c.lat === "number" && typeof c.lng === "number") {
        score += Math.max(0, 50 - distanceTo(c));
      }
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.c);

  // Same-district/near-pin matches weren't enough (e.g. a district with
  // only one listing of this gender) — fill the rest from the same-gender
  // pool, closest pin first, rather than showing an empty section.
  if (related.length < 4) {
    const already = new Set(related.map((c) => c.id));
    const filler = pool
      .filter((c) => !already.has(c.id))
      .sort((a, b) => distanceTo(a) - distanceTo(b))
      .slice(0, 4 - related.length);
    related = related.concat(filler);
  }
  related = related.slice(0, 4);

  return { sameBuilding, related };
}

function relatedCardHtml(pubL, lang) {
  const img = pubL.cover;
  const typeLabel = ROOM_TYPE_LABEL[pubL.roomType] || pubL.roomType;
  return `<a class="related-card" href="/accommodation/${pubL.slug}?lang=${lang}">
    ${img ? `<img src="${escapeHtml(img)}" loading="lazy" referrerpolicy="no-referrer" alt="${escapeHtml(pubL.title)}">` : `<div class="related-card-noimg"><i class="fa-solid fa-image"></i></div>`}
    <div class="related-card-body">
      <div class="related-card-title">${escapeHtml(pubL.title)}</div>
      <div class="related-card-meta">${escapeHtml(pubL.district)} &middot; ${escapeHtml(typeLabel)}</div>
      <div class="related-card-price">${escapeHtml(pubL.monthlyRent)} ${escapeHtml(pubL.currency)}</div>
    </div>
  </a>`;
}

function relatedSectionHtml(heading, items, lang) {
  if (!items.length) return "";
  return `<div class="section related-section"><h3>${heading}</h3><div class="related-grid">${items.map((it) => relatedCardHtml(it, lang)).join("")}</div></div>`;
}

const GENDER_BADGE = {
  en: { girls: "Women Only", boys: "Men Only", mixed: "Mixed" },
  ar: { girls: "للسيدات فقط", boys: "للرجال فقط", mixed: "مختلط" },
  tr: { girls: "Sadece Kadın", boys: "Sadece Erkek", mixed: "Karma" },
};

// Pure presentation logic — derives a visual theme from the listing's
// existing genderPolicy free-text field. No new data field, no stored
// listing is changed; this only decides which CSS accent variables apply.
// "mixed" must be checked before the female/male patterns: a policy like
// "Mixed (Male & Female)" contains the substring "female", which would
// otherwise misclassify a mixed listing as women-only.
function genderTheme(genderPolicy) {
  const g = String(genderPolicy || "").toLowerCase();
  if (/mixed|both genders|male\s*(&|and)\s*female/.test(g)) return "mixed";
  if (/female|girl|women|woman/.test(g)) return "girls";
  if (/\bmale\b|\bboys?\b|\bmen\b/.test(g)) return "boys";
  return "neutral";
}

// Converts a landlord-supplied link into a safe embed. Only recognized
// YouTube/Vimeo/Google Drive patterns get an <iframe>; anything else (or a
// non-http(s) scheme, e.g. "javascript:") falls back to a plain outbound
// link so an admin-entered URL can never inject an arbitrary embedded origin.
function videoEmbedHtml(url, watchLabel) {
  const raw = String(url || "").trim();
  if (!/^https?:\/\//i.test(raw)) return "";
  let embedSrc = "";
  const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  const vimeo = !yt && raw.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const drive = !yt && !vimeo && raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (yt) embedSrc = `https://www.youtube.com/embed/${yt[1]}`;
  else if (vimeo) embedSrc = `https://player.vimeo.com/video/${vimeo[1]}`;
  else if (drive) embedSrc = `https://drive.google.com/file/d/${drive[1]}/preview`;
  if (embedSrc) {
    return `<div class="video-wrap"><iframe src="${embedSrc}" title="Video" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
  }
  return `<p><a href="${escapeHtml(raw)}" target="_blank" rel="noopener noreferrer">${watchLabel} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.75em"></i></a></p>`;
}

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const GA_SNIPPET = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-RJ10YL2GD4"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-RJ10YL2GD4');</script>`;

function errorPage(lang, code, message) {
  const t = LABELS[lang] || LABELS.en;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${GA_SNIPPET}<title>${code} — Roomist by MATARIST</title><meta name="robots" content="noindex">
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=DM+Sans:wght@400;600&display=swap" rel="stylesheet"></head>
  <body style="font-family:'DM Sans',sans-serif;text-align:center;padding:120px 20px;background:#15121b;color:#f3ede4;margin:0">
  <h1 style="font-family:'Cormorant Garamond',serif;font-size:3rem;color:#b8955e;margin-bottom:12px">${code}</h1>
  <p style="color:#a99bb0;margin-bottom:24px">${escapeHtml(message)}</p>
  <a href="/accommodation/" style="color:#b8955e;text-decoration:none;font-weight:600;border:1px solid #362c42;padding:10px 22px;border-radius:8px">${t.back}</a>
  </body></html>`;
}

function page404(lang, msg) {
  const t = LABELS[lang] || LABELS.en;
  return errorPage(lang, 404, msg || t.notFound);
}

function page410(lang) {
  const t = LABELS[lang] || LABELS.en;
  return errorPage(lang, 410, t.gone);
}

// Hand-written intro copy for the districts with the most listings — real
// sentences read better and rank better than a templated one. Every other
// district still gets its own indexable page via the generic fallback
// sentence in DISTRICT_PAGE_LABELS.intro below, just without a custom line.
const DISTRICT_BLURB = {
  en: {
    "Şişli": "Şişli is one of Istanbul's most central and well-connected districts, close to Mecidiyeköy, Nişantaşı and major metro lines.",
    "Avcılar": "Avcılar is a popular district for university students thanks to its proximity to Istanbul University – Avcılar Campus and the Metrobüs line.",
    "Esenyurt": "Esenyurt is a fast-growing district popular with students and newcomers to Istanbul for its affordable rents and convenient location.",
    "Fatih": "Fatih sits in the heart of historic Istanbul, with easy access to Aksaray, Zeytinburnu and several university campuses.",
    "Bahçelievler": "Bahçelievler is a well-connected residential district on the European side, close to Şirinevler and the Metrobüs line.",
    "Beylikdüzü": "Beylikdüzü is a quieter, affordable district on the western edge of the European side, popular with students and families alike.",
  },
  ar: {
    "Şişli": "تعتبر شيشلي من أكثر مناطق إسطنبول مركزية وقربًا من المواصلات، بالقرب من مجيديكوي ونيشانتاشي وخطوط المترو الرئيسية.",
    "Avcılar": "أفجلار منطقة مفضلة لدى طلاب الجامعات لقربها من جامعة إسطنبول - فرع أفجلار وخط المتروبوس.",
    "Esenyurt": "إسنيورت من أسرع المناطق نموًا، ومفضلة لدى الطلاب والقادمين الجدد لإسطنبول بسبب أسعارها المناسبة وموقعها المتصل بالمواصلات.",
    "Fatih": "تقع الفاتح في قلب إسطنبول التاريخية، بالقرب من أكسراي وزيتون بورنو وعدة حرم جامعي.",
    "Bahçelievler": "باهتشلي إيفلر منطقة سكنية متصلة جيدًا بالمواصلات في الجانب الأوروبي، بالقرب من شيرين إيفلر وخط المتروبوس.",
    "Beylikdüzü": "بيليك دوزو منطقة هادئة واقتصادية في الطرف الغربي من الجانب الأوروبي، مفضلة لدى الطلاب والعائلات.",
  },
};

const DISTRICT_PAGE_LABELS = {
  en: {
    title: (d) => `Furnished Rooms for Rent in ${d}, Istanbul | Roomist by MATARIST`,
    desc: (d) => `Browse furnished single, double and shared rooms for girls, boys and mixed in ${d}, Istanbul. Verified listings — contact Roomist directly on WhatsApp.`,
    h1: (d) => `Rooms for Rent in ${d}, Istanbul`,
    fallbackIntro: (d) => `Roomist lists verified furnished rooms in ${d} for students and young professionals — girls-only, boys-only and mixed options available.`,
    listingsHeading: "Available Rooms",
    noListings: (d) => `No rooms are currently listed in ${d} — message us on WhatsApp and we'll let you know as soon as one opens up, or browse all Istanbul listings below.`,
    browseAll: "Browse all Istanbul listings",
    whatsappCta: "Ask us on WhatsApp",
    back: "← All Roomist listings",
  },
  ar: {
    title: (d) => `غرف مفروشة للإيجار في ${d}، إسطنبول | Roomist by MATARIST`,
    desc: (d) => `تصفح غرف مفردة ومزدوجة ومشتركة للبنات والأولاد والمختلط في ${d}، إسطنبول. إعلانات موثقة — تواصل مباشرة مع Roomist على واتساب.`,
    h1: (d) => `غرف للإيجار في ${d}، إسطنبول`,
    fallbackIntro: (d) => `يعرض Roomist غرفًا مفروشة موثقة في ${d} للطلاب والمهنيين الشباب — خيارات للبنات فقط، للأولاد فقط، ومختلط.`,
    listingsHeading: "الغرف المتاحة",
    noListings: (d) => `لا توجد غرف متاحة حاليًا في ${d} — راسلنا على واتساب وهنبلغك أول ما تتوفر غرفة، أو تصفح كل سكنات إسطنبول تحت.`,
    browseAll: "تصفح كل سكنات إسطنبول",
    whatsappCta: "اسألنا على واتساب",
    back: "← كل إعلانات Roomist",
  },
  tr: {
    title: (d) => `${d}, İstanbul'da Kiralık Eşyalı Odalar | Roomist by MATARIST`,
    desc: (d) => `${d}, İstanbul'da kadın, erkek ve karma eşyalı tek/çift/paylaşımlı odaları inceleyin. Doğrulanmış ilanlar — WhatsApp'tan Roomist'e ulaşın.`,
    h1: (d) => `${d}, İstanbul'da Kiralık Odalar`,
    fallbackIntro: (d) => `Roomist, öğrenciler ve genç profesyoneller için ${d}'de doğrulanmış eşyalı odalar sunar — sadece kadın, sadece erkek ve karma seçenekler mevcuttur.`,
    listingsHeading: "Mevcut Odalar",
    noListings: (d) => `${d}'de şu anda listelenmiş oda yok — WhatsApp'tan yazın, bir oda açılır açılmaz haber verelim, ya da aşağıdan tüm İstanbul ilanlarına göz atın.`,
    browseAll: "Tüm İstanbul ilanlarına göz at",
    whatsappCta: "WhatsApp'tan sorun",
    back: "← Tüm Roomist ilanları",
  },
};

// Server-rendered district landing page — same purpose as renderListing
// above (real content on the first response, not a JS-filled shell) but
// for a whole district instead of one room, so "rooms in Şişli" has its
// own indexable URL/title/meta instead of only existing as a filter state
// on the single hub page. Routed through the same /accommodation/:slug
// redirect as listings; the handler below tries DISTRICT_BY_SLUG first.
function renderDistrictPage(district, lang, allListings) {
  const t = DISTRICT_PAGE_LABELS[lang] || DISTRICT_PAGE_LABELS.en;
  const slug = slugify(district);
  const canonical = `${SITE}/accommodation/${slug}`;
  const pub = allListings.filter((l) => isPubliclyVisible(l) && l.district === district).map(toPublicListing);
  const blurb = (DISTRICT_BLURB[lang] && DISTRICT_BLURB[lang][district]) || t.fallbackIntro(district);
  const cardsHtml = pub.length
    ? `<div class="related-grid">${pub.map((p) => relatedCardHtml(p, lang)).join("")}</div>`
    : `<p class="district-empty">${escapeHtml(t.noListings(district))}</p><p><a class="wa-btn" style="display:inline-flex" href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener">${escapeHtml(t.whatsappCta)}</a></p>`;

  return `<!doctype html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
${GA_SNIPPET}
<title>${escapeHtml(t.title(district))}</title>
<meta name="description" content="${escapeHtml(t.desc(district))}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(t.title(district))}">
<meta property="og:description" content="${escapeHtml(t.desc(district))}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}/roomist-covers/roomist-share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;600;700&family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--bg:#15121b;--surface:#241c30;--gold:#b8955e;--gold-light:#d4b480;--text:#f3ede4;--text-muted:#a99bb0;--border:#362c42}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'DM Sans',sans-serif;background:var(--bg);color:var(--text);padding:0 5% 60px}
[dir="rtl"] body{font-family:'Cairo','DM Sans',sans-serif}
header{padding:20px 0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);margin-bottom:28px}
.logo{color:var(--gold);font-weight:700;letter-spacing:0.06em;text-decoration:none;text-transform:uppercase;font-size:1rem}
header a.back{color:var(--text-muted);text-decoration:none;font-size:0.85rem}
h1{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:clamp(1.8rem,4vw,2.6rem);margin-bottom:14px;color:var(--text)}
[dir="rtl"] h1{font-family:'Cairo',sans-serif}
.intro{color:var(--text-muted);line-height:1.75;max-width:760px;margin-bottom:32px;font-size:1rem}
h2{font-size:1.2rem;color:var(--gold);margin-bottom:16px}
.related-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px;margin-bottom:36px}
.related-card{display:block;background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit;transition:border-color 0.2s,transform 0.2s}
.related-card:hover{border-color:var(--gold);transform:translateY(-2px)}
.related-card img{width:100%;height:120px;object-fit:cover;display:block;background:var(--surface)}
.related-card-noimg{width:100%;height:120px;display:flex;align-items:center;justify-content:center;background:var(--surface);color:var(--text-muted);font-size:1.4rem}
.related-card-body{padding:10px 12px}
.related-card-title{font-size:0.85rem;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.related-card-meta{font-size:0.72rem;color:var(--text-muted);margin-top:2px}
.related-card-price{font-size:0.82rem;font-weight:700;color:var(--gold-light);margin-top:4px}
.district-empty{color:var(--text-muted);margin-bottom:16px}
.wa-btn{display:inline-flex;align-items:center;gap:10px;background:#25D366;color:#fff;padding:13px 26px;border-radius:10px;text-decoration:none;font-weight:700;font-size:0.9rem}
.browse-all{display:inline-block;margin-top:8px;color:var(--gold-light);text-decoration:none;font-size:0.88rem;font-weight:600}
</style>
</head>
<body>
<header><a class="logo" href="/accommodation/">ROOMIST</a><a class="back" href="/accommodation/">${escapeHtml(t.back)}</a></header>
<h1>${escapeHtml(t.h1(district))}</h1>
<p class="intro">${escapeHtml(blurb)}</p>
<h2>${escapeHtml(t.listingsHeading)}${pub.length ? ` (${pub.length})` : ""}</h2>
${cardsHtml}
<a class="browse-all" href="/accommodation/">${escapeHtml(t.browseAll)} →</a>
</body></html>`;
}

function renderListing(listing, lang, previewToken, allListings) {
  const isPreview = !!previewToken;
  const t = LABELS[lang] || LABELS.en;
  const rt = RELATED_LABELS[lang] || RELATED_LABELS.en;
  const pub = toPublicListing(listing);
  const { sameBuilding, related } = findRelatedListings(pub, allListings || []);
  const relatedHtml = relatedSectionHtml(rt.sameBuilding, sameBuilding, lang) + relatedSectionHtml(rt.nearby, related, lang);
  const title = `${escapeHtml(pub.title)} — ${escapeHtml(pub.district)} | Roomist by MATARIST`;
  const descSource = pub.description || `${ROOM_TYPE_LABEL[pub.roomType] || pub.roomType} in ${pub.district}, Istanbul.`;
  const description = escapeHtml(String(descSource).slice(0, 160));
  const canonical = `${SITE}/accommodation/${pub.slug}`;
  // In preview mode (a draft/unpublished listing), the photo-serving
  // endpoint requires either a session or this same scoped preview token —
  // a plain <img> can't carry an Authorization header, so the token has to
  // ride along on the image URL itself instead.
  const previewQS = isPreview ? `&preview=${encodeURIComponent(previewToken)}` : "";
  const photoUrl = (k) => `/.netlify/functions/accommodation-listings?photo=${encodeURIComponent(k)}${previewQS}`;
  // The cover comes first everywhere: top of the gallery, lightbox and link
  // preview. It is either one of the photos (already first in pub.photos) or a
  // still taken from the listing's own video.
  const photos = pub.photos || [];
  const coverKey = photos.find((k) => pub.cover === photoPath(k));
  const coverUrl = coverKey ? photoUrl(coverKey) : pub.cover;
  const galleryUrls = [coverUrl, ...photos.filter((k) => k !== coverKey).map(photoUrl)].filter(Boolean);
  const ogImage = coverUrl && coverUrl.startsWith("/") ? `${SITE}${coverUrl}` : coverUrl;
  const rentedBadge = pub.status === "rented" ? `<div class="status-badge status-rented">${t.rented}</div>` : "";
  const theme = genderTheme(pub.genderPolicy);
  const genderLabels = GENDER_BADGE[lang] || GENDER_BADGE.en;
  const genderBadge = theme === "girls" ? `<div class="status-badge status-gender">${genderLabels.girls}</div>` : theme === "boys" ? `<div class="status-badge status-gender">${genderLabels.boys}</div>` : theme === "mixed" ? `<div class="status-badge status-gender">${genderLabels.mixed}</div>` : "";

  const videoUrls = Array.isArray(pub.videoUrls) ? pub.videoUrls.filter(Boolean) : [];
  const videoEmbeds = videoUrls.map((u) => videoEmbedHtml(u, t.watchVideo)).filter(Boolean).join("");
  // Every listing has the same layout: room picture on top, video further down
  // with a button on the picture that jumps to it.
  const videoHtml = videoEmbeds ? `<div class="section" id="video"><h3>${t.video}</h3>${videoEmbeds}</div>` : "";
  const playButton = videoEmbeds ? `<a class="gallery-play" href="#video">&#9654; ${t.watchVideo}</a>` : "";
  const img = (src, i) => `<img src="${escapeHtml(src)}" loading="${i ? "lazy" : "eager"}" referrerpolicy="no-referrer" alt="${escapeHtml(pub.title)}" onclick="openLightbox(${i})">`;
  const galleryHtml = galleryUrls.length
    ? `<div class="gallery ${galleryUrls.length === 1 ? "single" : ""}">
        <div class="gallery-main">${img(galleryUrls[0], 0)}${playButton}</div>
        ${galleryUrls.length > 1 ? `<div class="gallery-side n${Math.min(galleryUrls.length - 1, 4)}">${galleryUrls.slice(1, 5).map((u, i) => img(u, i + 1)).join("")}</div>` : ""}
      </div>`
    : `<div class="gallery-empty"><i class="fa-solid fa-image"></i></div>`;

  const mapHtml = typeof pub.lat === "number" && typeof pub.lng === "number"
    ? `<div class="section"><h3>${t.transport}</h3>
       <div id="map"></div>
       <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
       <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
       <script>
       var m=L.map('map',{scrollWheelZoom:false,dragging:false,tap:false}).setView([${pub.lat},${pub.lng}],14);
       L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap contributors'}).addTo(m);
       L.marker([${pub.lat},${pub.lng}]).addTo(m);
       var mapHintText={en:'Tap to interact with the map',ar:'اضغط للتفاعل مع الخريطة',tr:'Haritayla etkileşim için dokunun'};
       var mapHint=document.createElement('div');
       mapHint.className='map-hint';
       mapHint.innerHTML='<span>👆 '+(mapHintText['${lang}']||mapHintText.en)+'</span>';
       mapHint.addEventListener('click',function(){ m.scrollWheelZoom.enable(); m.dragging.enable(); m.tap&&m.tap.enable(); mapHint.classList.add('hidden'); setTimeout(function(){mapHint.remove();},300); });
       m.getContainer().appendChild(mapHint);
       </script>
       <div class="map-gmaps-link"><a href="https://www.google.com/maps?q=${pub.lat},${pub.lng}" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> ${t.googleMaps}</a></div>`
    : "";
  const cueText = { en: "Price and details below", ar: "السعر والتفاصيل تحت", tr: "Fiyat ve detaylar aşağıda" }[lang] || "Price and details below";
  const langLinks = [["en", "English"], ["ar", "العربية"], ["tr", "Türkçe"]]
    .map(([code, name]) => `<a class="${code === lang ? "on" : ""}" href="?lang=${code}${previewQS}">${name}</a>`).join("");
  const waText = encodeURIComponent(`Hi, I'm interested in: ${pub.title} (${pub.district}) — ${canonical}`);

  const stat = (label, value, emphasize) => `<div class="stat${emphasize ? " price" : ""}"><label>${label}</label><span>${value || "—"}</span></div>`;

  return `<!doctype html>
<html lang="${lang}" data-gender="${theme}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${GA_SNIPPET}
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
${ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${escapeHtml(ogImage)}">` : ""}
${isPreview ? `<meta name="robots" content="noindex, nofollow">` : ""}
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;600;700&family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
<style>
:root{
  --bg:#15121b; --surface:#241c30; --surface-2:#2b2138;
  --gold:#b8955e; --gold-light:#d4b480;
  --text:#f3ede4; --text-muted:#a99bb0; --text-faint:#786a85;
  --border:#362c42; --border-soft:#2d2436;
  --accent:#b8955e; --accent-soft:rgba(184,149,94,0.14); --accent-badge:rgba(184,149,94,0.30); --accent-glow:rgba(184,149,94,0.25);
}
/* Same strength as the hub page: the gender theme overrides the card's
   own --surface, not just the accent color, so "Women Only" / "Men Only"
   listings read as genuinely different-colored pages at a glance. */
[data-gender="girls"]{
  --accent:#e879ad; --accent-soft:rgba(232,121,173,0.22); --accent-badge:rgba(184,52,117,0.65); --accent-glow:rgba(232,121,173,0.32);
  --surface:#3a1a30; --surface-2:#49213c;
}
[data-gender="boys"]{
  --accent:#6b8fb8; --accent-soft:rgba(107,143,184,0.22); --accent-badge:rgba(23,36,58,0.80); --accent-glow:rgba(107,143,184,0.26);
  --surface:#142338; --surface-2:#1a2d47;
}
[data-gender="mixed"]{
  --accent:#b39ddb; --accent-soft:rgba(179,157,219,0.22); --accent-badge:rgba(106,76,147,0.65); --accent-glow:rgba(179,157,219,0.30);
  --surface:#241a3a; --surface-2:#2d2047;
}
*{box-sizing:border-box}
/* Page background: same soft gold/violet/teal ambient glows, dense star
   field, milky-way haze and MATARIST icon watermark as the hub page —
   consistency across the whole accommodation section, not a flat fill. */
body{
  font-family:'DM Sans',sans-serif;background-color:var(--bg);color:var(--text);margin:0;padding:0;-webkit-font-smoothing:antialiased;
  background-image:
    radial-gradient(ellipse 950px 560px at 10% 0%, rgba(184,149,94,0.16), transparent 60%),
    radial-gradient(ellipse 760px 560px at 100% 25%, rgba(184,149,94,0.11), transparent 55%),
    radial-gradient(ellipse 860px 640px at 4% 85%, rgba(184,149,94,0.11), transparent 60%),
    radial-gradient(ellipse 820px 600px at 78% 55%, rgba(120,90,170,0.09), transparent 62%),
    radial-gradient(ellipse 700px 500px at 30% 70%, rgba(70,110,150,0.07), transparent 60%),
    linear-gradient(115deg, transparent 32%, rgba(200,190,255,0.05) 45%, rgba(230,210,255,0.08) 50%, rgba(200,190,255,0.05) 55%, transparent 68%),
    radial-gradient(circle 70px at 13% 16%, rgba(212,180,128,0.4), rgba(212,180,128,0.1) 60%, transparent 78%),
    radial-gradient(circle 50px at 90% 72%, rgba(120,150,200,0.4), rgba(120,150,200,0.1) 60%, transparent 78%),
    radial-gradient(1.4px 1.4px at 15px 25px, rgba(243,237,228,0.8), transparent),
    radial-gradient(1px 1px at 55px 85px, rgba(243,237,228,0.55), transparent),
    radial-gradient(1.6px 1.6px at 95px 40px, rgba(212,180,128,0.7), transparent),
    radial-gradient(1px 1px at 120px 110px, rgba(243,237,228,0.5), transparent),
    radial-gradient(1.3px 1.3px at 35px 140px, rgba(212,180,128,0.6), transparent),
    radial-gradient(1.8px 1.8px at 20px 30px, rgba(243,237,228,0.8), transparent),
    radial-gradient(1.2px 1.2px at 90px 110px, rgba(243,237,228,0.6), transparent),
    radial-gradient(2px 2px at 150px 60px, rgba(212,180,128,0.7), transparent),
    radial-gradient(1.2px 1.2px at 180px 150px, rgba(243,237,228,0.55), transparent),
    radial-gradient(1.5px 1.5px at 50px 170px, rgba(212,180,128,0.6), transparent),
    radial-gradient(1px 1px at 120px 20px, rgba(243,237,228,0.5), transparent),
    radial-gradient(2.4px 2.4px at 60px 90px, rgba(243,237,228,0.75), transparent),
    radial-gradient(1.2px 1.2px at 200px 210px, rgba(212,180,128,0.55), transparent),
    radial-gradient(1.6px 1.6px at 260px 40px, rgba(243,237,228,0.5), transparent),
    radial-gradient(1.2px 1.2px at 320px 260px, rgba(243,237,228,0.45), transparent),
    radial-gradient(2px 2px at 380px 120px, rgba(212,180,128,0.5), transparent),
    url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjM1NCAzMjAgMzM0IDI0MSI+PGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMC4wMDAwMDAsMTAyNC4wMDAwMDApIHNjYWxlKDAuMTAwMDAwLC0wLjEwMDAwMCkiIGZpbGw9InJnYmEoMTg0LDE0OSw5NCwwLjEyKSIgc3Ryb2tlPSJub25lIj48cGF0aCBkPSJNNjYxOSA2OTIxIGMtODYgLTI3IC0zMDMgLTE4NSAtNDE0IC0zMDAgLTI5IC0zMSAtNDcgLTQxIC03MCAtNDEgLTE2IDEgLTE4NyAyMCAtMzgwIDQ0IGwtMzUwIDQ0IC01MyAtNDUgYy0yOSAtMjUgLTUwIC00OSAtNDUgLTU0IDUgLTUgMTM3IC01OSAyOTQgLTEyMSAxNTcgLTYyIDI4NyAtMTE3IDI4OSAtMTIyIDMgLTEyIC02MzYgLTYwNCAtODIwIC03NTggLTMwMSAtMjUzIC02MTggLTQ1MyAtODI3IC01MjQgLTYxIC0yMSAtOTkgLTI3IC0xNzMgLTI4IC0xMjEgLTEgLTE1OSAxOCAtMTk5IDEwMyAtMjMgNTAgLTI2IDY4IC0yNSAxNjEgMCA4NyA1IDExOCAyNyAxNzkgbDI2IDczIC0yNiAtMjMgYy0xMzkgLTEzMCAtMjI2IC0zMzMgLTIwMyAtNDczIDM0IC0yMTEgMjI5IC0zMDEgNTQwIC0yNTEgNDAwIDY1IDc4NCAzMjUgMTY3OSAxMTM5IDExMyAxMDIgMjA4IDE4NiAyMTIgMTg2IDQgMCA1NSAtMTA5IDExNCAtMjQyIDU5IC0xMzQgMTE5IC0yNzAgMTM0IC0zMDIgbDI3IC02MCA1NiA1MCBjMzEgMjcgNTggNTQgNjAgNTkgMyA2IC0xMiAxMzQgLTMzIDI4NSAtMjEgMTUxIC00MyAzMjMgLTUwIDM4MiBsLTEyIDEwOCA5MCA5NCBjMTk4IDIwNiAyODQgMzU3IDIzNiA0MTQgLTIxIDI1IC02NiAzNSAtMTA0IDIzeiIvPjxwYXRoIGQ9Ik00MDMwIDU3OTEgYzAgLTU4OSAyIC02ODAgMTUgLTY5MSAyMCAtMTcgNjkgLTcgMTg4IDM3IGw5NyAzNiAwIDM4NiAwIDM4NiAxNzkgLTI2OSBjOTkgLTE0NyAxODIgLTI3MCAxODUgLTI3MyA0IC00IDE1MiA4NSAyNDkgMTQ4IDggNiAtMTkzIDMxMSAtNTI3IDgwMiBsLTgwIDExNyAtMTUzIDAgLTE1MyAwIDAgLTY3OXoiLz48cGF0aCBkPSJNNTg2MyA1Nzg3IGwtMTQzIC0xMjIgMyAtNDMwIDIgLTQzMCAxNDUgMCAxNDUgMCAzIDU1MyBjMSAzMDMgLTEgNTUyIC01IDU1MSAtNSAwIC03MiAtNTUgLTE1MCAtMTIyeiIvPjwvZz48L3N2Zz4=");
  background-position:0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 0 0, 78% 60%;
  background-size:auto, auto, auto, auto, auto, auto, auto, auto, 150px 150px, 150px 150px, 150px 150px, 150px 150px, 150px 150px, 260px 260px, 260px 260px, 260px 260px, 260px 260px, 260px 260px, 260px 260px, 420px 420px, 420px 420px, 420px 420px, 420px 420px, 420px 420px, 620px auto;
  background-repeat:no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, repeat, no-repeat;
  background-attachment:fixed;
}
[dir="rtl"] body{font-family:'Cairo','DM Sans',sans-serif}
html[lang="ar"]{direction:rtl}
h1,h3{font-family:'Cormorant Garamond',serif;font-weight:600}
html[lang="ar"] h1, html[lang="ar"] h3{font-family:'Cairo',sans-serif;font-weight:700}
.topbar{background:rgba(21,18,27,0.92);border-bottom:1px solid var(--border-soft);padding:16px 5%;position:sticky;top:0;z-index:10}
a.back{color:var(--gold);text-decoration:none;font-size:0.85rem;font-weight:600}
.wrap{max-width:860px;margin:0 auto;padding:28px 5% 70px}
.badges{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.status-badge{display:inline-block;padding:6px 14px;border-radius:20px;font-size:0.72rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase}
.status-preview{background:#1f6feb;color:#fff}
.status-rented{background:#7a2e2e;color:#f3ede4}
.status-gender{background:var(--accent-badge);border:1px solid var(--accent);color:var(--text)}
h1{font-size:clamp(1.7rem,3.4vw,2.3rem);margin:0 0 6px;line-height:1.2}
.meta{color:var(--text-muted);margin-bottom:22px;font-size:0.92rem}
.meta .dot{margin:0 8px;opacity:0.5}
.gallery{display:grid;grid-template-columns:1.5fr 1fr;grid-template-rows:380px;gap:8px;margin-bottom:28px;border-radius:16px;overflow:hidden;height:380px;border:2px solid var(--accent-soft);box-shadow:0 0 0 1px rgba(0,0,0,0.2),0 18px 44px rgba(0,0,0,0.4)}
.gallery.single{grid-template-columns:1fr}
.gallery-main{height:100%;overflow:hidden;position:relative}
.gallery-main::after{content:"";position:absolute;inset:0;background:linear-gradient(to top, rgba(21,18,27,0.35) 0%, transparent 35%);pointer-events:none}
.gallery-main img{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer;transition:transform 0.5s ease}
.gallery-play{position:absolute;z-index:2;inset-inline-start:14px;bottom:14px;background:rgba(21,18,27,0.85);border:1px solid var(--gold);color:#fff;font-weight:700;font-size:0.85rem;padding:9px 16px;border-radius:30px;text-decoration:none}
.gallery-main:hover img{transform:scale(1.045)}
.gallery-side{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(2,1fr);gap:8px;height:100%}
.gallery-side img{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer;transition:transform 0.5s ease}
.gallery-side img:hover{transform:scale(1.08)}
.gallery-side img{min-height:0}
.gallery-side.n1{grid-template-columns:1fr;grid-template-rows:100%}
.gallery-side.n2{grid-template-columns:1fr}
.gallery-side.n3 img:first-child{grid-column:1/-1}
.gallery-empty{height:260px;border-radius:16px;background:var(--surface);border:2px solid var(--accent-soft);display:flex;align-items:center;justify-content:center;color:var(--text-faint);font-size:2rem;margin-bottom:28px}
@media(prefers-reduced-motion:reduce){.gallery-main img,.gallery-side img{transition:none}}
@media(max-width:640px){.gallery{grid-template-columns:1fr;grid-template-rows:auto;height:auto}.gallery-main{height:260px}.gallery-side,.gallery-side.n1,.gallery-side.n2{grid-template-columns:none;grid-template-rows:100%;grid-auto-flow:column;grid-auto-columns:1fr;height:110px}.gallery-side.n3 img:first-child{grid-column:auto}}
.lightbox{position:fixed;inset:0;background:rgba(10,8,14,0.94);display:none;align-items:center;justify-content:center;z-index:1000;padding:24px}
.lightbox.open{display:flex}
.lightbox img{max-width:min(92vw,1100px);max-height:86vh;object-fit:contain;border-radius:10px}
.lightbox-close{position:absolute;top:18px;inset-inline-end:24px;background:rgba(255,255,255,0.08);border:1px solid var(--border);color:var(--text);width:40px;height:40px;border-radius:50%;cursor:pointer;font-size:1.1rem;display:flex;align-items:center;justify-content:center}
.lightbox-nav{position:absolute;top:50%;transform:translateY(-50%);background:rgba(255,255,255,0.08);border:1px solid var(--border);color:var(--text);width:46px;height:46px;border-radius:50%;cursor:pointer;font-size:1.2rem;display:flex;align-items:center;justify-content:center}
.lightbox-prev{inset-inline-start:16px}
.lightbox-next{inset-inline-end:16px}
.lightbox-count{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);color:var(--text-muted);font-size:0.82rem}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--border-soft);border:1px solid var(--border);border-radius:14px;overflow:hidden;margin-bottom:28px}
.stat{background:var(--surface);padding:16px 18px}
.stat label{display:block;font-size:0.68rem;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:var(--text-faint);margin-bottom:4px}
.stat span{font-weight:700;color:var(--text);font-size:0.95rem}
.stat.price span{color:var(--gold-light);font-size:1.1rem}
.section{margin:28px 0}
.section h3{font-size:1.05rem;color:var(--gold);margin-bottom:10px;letter-spacing:0.01em}
.section p{color:var(--text-muted);line-height:1.75;font-size:0.94rem}
.video-wrap{position:relative;padding-top:56.25%;border-radius:14px;overflow:hidden;border:1px solid var(--border);background:var(--surface);margin-bottom:12px}
.video-wrap iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
#map{height:260px;border-radius:14px;border:1px solid var(--border);overflow:hidden;filter:saturate(0.85) brightness(0.92)}
.leaflet-popup-content-wrapper{background:var(--surface);color:var(--text);border-radius:8px}
.map-hint{position:absolute;inset:0;background:rgba(21,18,27,0.45);display:flex;align-items:center;justify-content:center;z-index:1000;cursor:pointer;transition:opacity 0.25s ease;opacity:1}
.map-hint.hidden{opacity:0;pointer-events:none}
.map-hint span{background:rgba(21,18,27,0.88);color:var(--text);border:1px solid var(--gold);padding:9px 18px;border-radius:20px;font-size:0.82rem;font-weight:600;pointer-events:none;white-space:nowrap}
.map-gmaps-link{text-align:end;margin-top:8px}
.map-gmaps-link a{color:var(--text-faint);text-decoration:none;font-size:0.78rem;font-weight:600;transition:color 0.2s}
.map-gmaps-link a:hover{color:var(--gold-light)}
.map-gmaps-link i{font-size:0.7rem;margin-inline-end:4px}
.wa-btn{display:inline-flex;align-items:center;gap:10px;background:#25D366;color:#fff;padding:15px 30px;border-radius:10px;text-decoration:none;font-weight:700;margin-top:8px;font-size:0.95rem;box-shadow:0 10px 26px rgba(37,211,102,0.25);transition:transform 0.2s}
.wa-btn:hover{transform:translateY(-2px)}

/* ===== Related listings: other rooms in the same building, and a short
   "similar nearby" list scored by district + map-pin distance. */
.related-section{margin-top:36px}
.related-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.related-card{display:block;background:var(--surface);border:1px solid var(--border-soft);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit;transition:border-color 0.2s,transform 0.2s}
.related-card:hover{border-color:var(--gold);transform:translateY(-2px)}
.related-card img{width:100%;height:100px;object-fit:cover;display:block;background:var(--surface-2)}
.related-card-noimg{width:100%;height:100px;display:flex;align-items:center;justify-content:center;background:var(--surface-2);color:var(--text-faint);font-size:1.4rem}
.related-card-body{padding:10px 12px}
.related-card-title{font-size:0.8rem;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.related-card-meta{font-size:0.7rem;color:var(--text-faint);margin-top:2px}
.related-card-price{font-size:0.78rem;font-weight:700;color:var(--gold-light);margin-top:4px}
@media(max-width:480px){.related-grid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}}

/* ===== Roomist mascot — same astronaut as the hub page, popping in once
   to say "great choice" and point at the WhatsApp button below. */
.mascot-chat{position:fixed;bottom:22px;inset-inline-end:22px;z-index:200}
/* Stands upright and normal at rest — the lean-in/edge-cling look lives
   only in the one-time intro animation (mascot-intro-pop below), not here. */
.mascot-toggle{position:relative;width:78px;height:96px;background:transparent;border:none;cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding:0;filter:drop-shadow(0 10px 18px rgba(0,0,0,0.5));transition:transform 0.2s;transform-origin:bottom right}
[dir="rtl"] .mascot-toggle{transform-origin:bottom left}
.mascot-toggle:hover{transform:scale(1.06)}
.mascot-svg{display:block;width:78px;height:96px;animation:mascot-bob 3.2s ease-in-out infinite}
.mascot-arm-wave{transform-origin:84px 84px;animation:mascot-arm-right 9s ease-in-out infinite}
.mascot-arm-left{transform-origin:36px 84px;animation:mascot-arm-left 9s ease-in-out infinite}
.mascot-face-default{animation:mascot-face-default 9s ease-in-out infinite}
.mascot-face-laugh{animation:mascot-face-laugh 9s ease-in-out infinite}
@keyframes mascot-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes mascot-arm-right{0%,4%{transform:rotate(0deg)}8%{transform:rotate(-20deg)}12%{transform:rotate(8deg)}16%{transform:rotate(-16deg)}20%{transform:rotate(6deg)}24%{transform:rotate(0deg)}28%{transform:rotate(-32deg)}33%{transform:rotate(-36deg)}40%{transform:rotate(-10deg)}44%,100%{transform:rotate(0deg)}}
@keyframes mascot-arm-left{0%,26%{transform:rotate(0deg)}28%{transform:rotate(22deg)}33%{transform:rotate(26deg)}40%{transform:rotate(8deg)}44%{transform:rotate(0deg)}48%{transform:rotate(-16deg)}52%{transform:rotate(10deg)}56%{transform:rotate(-6deg)}60%,100%{transform:rotate(0deg)}}
@keyframes mascot-face-default{0%,26%{opacity:1}30%,36%{opacity:0}40%,100%{opacity:1}}
@keyframes mascot-face-laugh{0%,26%{opacity:0}30%,36%{opacity:1}40%,100%{opacity:0}}
.mascot-ping{position:absolute;top:2px;inset-inline-end:2px;width:15px;height:15px;background:#e8597a;border:2px solid var(--bg);border-radius:50%;animation:mascot-pulse 1.8s infinite}
@keyframes mascot-pulse{0%{box-shadow:0 0 0 0 rgba(232,89,122,0.6)}70%{box-shadow:0 0 0 10px rgba(232,89,122,0)}100%{box-shadow:0 0 0 0 rgba(232,89,122,0)}}
.mascot-toggle.mascot-intro-zoom{animation:mascot-intro-pop 4s cubic-bezier(.22,1,.36,1) 1}
/* Flies in from the side like it's drifting in zero gravity — a gentle
   weightless wobble rather than a tilted "gripping the edge" lean — then
   settles level and looks at the screen by 40%, before the wave plays, and
   stays upright for the rest of the sequence and at rest afterward. */
@keyframes mascot-intro-pop{
  0%{transform:scale(0.2) translate(60px,46px) rotate(10deg)}
  10%{transform:scale(0.85) translate(38px,-14px) rotate(-7deg)}
  20%{transform:scale(1.7) translate(16px,10px) rotate(6deg)}
  28%{transform:scale(2.4) translate(4px,-6px) rotate(-3deg)}
  34%{transform:scale(2.9) translate(0,3px) rotate(2deg)}
  40%{transform:scale(2.9) translate(0,0) rotate(0deg)}
  88%{transform:scale(2.9) translate(0,0) rotate(0deg)}
  100%{transform:scale(1) translate(0,0) rotate(0deg)}
}
/* Oxygen-tube exhaust: a few soft puffs trailing behind while it flies in
   (0-40% of the 4s intro only), drifting down/back and fading. */
.mascot-exhaust{position:absolute;bottom:2px;inset-inline-start:50%;width:0;height:0;pointer-events:none}
.mascot-puff{position:absolute;bottom:0;inset-inline-start:0;width:11px;height:11px;margin-inline-start:-5px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,0.95),rgba(184,149,94,0.45) 55%,transparent 100%);opacity:0;filter:blur(1px)}
.mascot-toggle.mascot-intro-zoom .mascot-puff{animation:mascot-puff-trail 1.6s ease-out 1}
.mascot-toggle.mascot-intro-zoom .mascot-puff:nth-child(2){animation-delay:0.22s}
.mascot-toggle.mascot-intro-zoom .mascot-puff:nth-child(3){animation-delay:0.44s}
.mascot-toggle.mascot-intro-zoom .mascot-puff:nth-child(4){animation-delay:0.66s}
@keyframes mascot-puff-trail{
  0%{opacity:0;transform:translate(0,0) scale(0.4)}
  18%{opacity:0.85;transform:translate(3px,5px) scale(0.8)}
  60%{opacity:0.4;transform:translate(-5px,20px) scale(1.3)}
  100%{opacity:0;transform:translate(-9px,32px) scale(1.6)}
}
/* The wave is driven from JS via plain style.transform writes — see the
   inline script below. A CSS descendant selector like
   ".mascot-intro-zoom .mascot-arm-wave" does not reliably match through
   the <use> reference into the shared <symbol> content, so an override
   written that way silently never applies. */
.mascot-intro-bubble{position:absolute;bottom:112px;inset-inline-end:-6px;max-width:240px;background:var(--surface);border:2px solid var(--gold);color:var(--text);padding:14px 20px;border-radius:18px;font-size:1.05rem;font-weight:800;box-shadow:0 20px 50px rgba(0,0,0,0.6);opacity:0;transform:translateY(10px) scale(0.9);transition:opacity 0.3s ease,transform 0.3s ease;pointer-events:none;z-index:201}
.mascot-intro-bubble.show{opacity:1;transform:translateY(0) scale(1)}
.mascot-intro-bubble::after{content:"";position:absolute;bottom:-8px;inset-inline-end:30px;width:16px;height:16px;background:var(--surface);border-inline-end:2px solid var(--gold);border-bottom:2px solid var(--gold);transform:rotate(45deg)}
@media(max-width:480px){.mascot-chat{inset-inline-end:14px;bottom:14px}}
.topbar{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.langs{display:flex;gap:4px;border:1px solid var(--gold);border-radius:30px;padding:3px}
.langs a{color:var(--text);text-decoration:none;font-weight:700;font-size:0.85rem;padding:7px 12px;border-radius:30px}
.langs a.on{background:var(--gold);color:#1a1420}
.scroll-cue{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:150;background:var(--gold);color:#1a1420;border:none;border-radius:40px;padding:12px 20px;font-family:inherit;font-weight:800;font-size:0.9rem;box-shadow:0 10px 30px rgba(0,0,0,0.55);cursor:pointer;white-space:nowrap;transition:opacity 0.3s}
.scroll-cue b{display:inline-block;animation:cue-bounce 1s infinite}
.scroll-cue.gone{opacity:0;pointer-events:none}
@keyframes cue-bounce{0%,100%{transform:translateY(-2px)}50%{transform:translateY(5px)}}
@media(max-width:480px){.scroll-cue{bottom:124px}}
@media(max-width:480px){.mascot-intro-bubble{display:none}.mascot-toggle.mascot-intro-zoom{animation:none}}
</style>
</head>
<body>
<div class="topbar"><a class="back" href="/accommodation/">&larr; ${t.back}</a><nav class="langs">${langLinks}</nav></div>
<button type="button" class="scroll-cue" id="scroll-cue" onclick="window.scrollBy({top:innerHeight*0.8,behavior:'smooth'})">${cueText} <b>⬇</b></button>
<script>addEventListener("scroll",function(){document.getElementById("scroll-cue").classList.toggle("gone",scrollY>200)},{passive:true});</script>
<div class="wrap">
<div class="badges">
${isPreview ? `<div class="status-badge" style="background:#1f6feb;color:#fff">PREVIEW — ${escapeHtml(listing.status)}</div>` : ""}
${rentedBadge}
${genderBadge}
</div>
<h1>${escapeHtml(pub.title)}</h1>
<div class="meta">${escapeHtml(pub.district)}<span class="dot">&middot;</span>${escapeHtml(ROOM_TYPE_LABEL[pub.roomType] || pub.roomType)}</div>
${galleryHtml}
<div class="stats">
${stat(t.rent, `${escapeHtml(pub.monthlyRent)} ${escapeHtml(pub.currency)}`, true)}
${stat(t.deposit, escapeHtml(pub.deposit))}
${stat(t.bills, escapeHtml(pub.bills))}
${stat(t.furnishing, escapeHtml(pub.furnishing))}
${stat(t.gender, escapeHtml(pub.genderPolicy))}
${stat(t.transport, escapeHtml(pub.transport))}
</div>
${pub.description ? `<div class="section"><h3>${lang === "ar" ? "الوصف" : lang === "tr" ? "Açıklama" : "About this place"}</h3><p>${escapeHtml(pub.description)}</p></div>` : ""}
${videoHtml}
${pub.rules ? `<div class="section"><h3>${t.rules}</h3><p>${escapeHtml(pub.rules)}</p></div>` : ""}
${mapHtml}
<a class="wa-btn" href="https://wa.me/${WHATSAPP}?text=${waText}" target="_blank" rel="noopener">
<i class="fa-brands fa-whatsapp"></i> ${t.contact}
</a>
${relatedHtml}
</div>

<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <linearGradient id="mascotGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f3ede4"/>
      <stop offset="100%" stop-color="#c3bcd4"/>
    </linearGradient>
  </defs>
  <symbol id="mascot-icon" viewBox="0 0 120 150">
    <path d="M32 94 C32 76 44 66 60 66 C76 66 88 76 88 94 L88 120 C88 134 76 142 60 142 C44 142 32 134 32 120 Z" fill="url(#mascotGrad)"/>
    <circle cx="60" cy="102" r="8" fill="var(--gold)"/>
    <circle cx="60" cy="102" r="3.2" fill="#fff" opacity="0.65"/>
    <ellipse cx="60" cy="70" rx="28" ry="8" fill="#9a93ab"/>
    <circle cx="60" cy="40" r="35" fill="url(#mascotGrad)"/>
    <ellipse cx="60" cy="42" rx="26" ry="24" fill="#241c30"/>
    <path d="M38 28 Q50 20 64 23" stroke="#fff" stroke-width="4" fill="none" opacity="0.22" stroke-linecap="round"/>
    <g class="mascot-face-default">
      <circle cx="50" cy="44" r="4" fill="var(--gold-light)"/>
      <circle cx="70" cy="44" r="4" fill="var(--gold-light)"/>
      <path d="M50 52 Q60 57 70 52" stroke="var(--gold-light)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    </g>
    <g class="mascot-face-laugh" opacity="0">
      <path d="M46 44 Q50 40 54 44" stroke="var(--gold-light)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M66 44 Q70 40 74 44" stroke="var(--gold-light)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <ellipse cx="60" cy="53" rx="8" ry="6" fill="var(--gold-light)"/>
    </g>
    <path d="M96 10 L98 15 103 17 98 19 96 24 94 19 89 17 94 15 Z" fill="#fff" opacity="0.85"/>
    <!-- arms drawn LAST (on top of the head) so a raised waving hand shows
         in front of the helmet instead of being hidden behind it -->
    <g class="mascot-arm-left" style="transform-origin:36px 84px">
      <ellipse cx="38" cy="80" rx="12" ry="9" fill="url(#mascotGrad)"/>
      <rect x="20" y="80" width="16" height="34" rx="8" fill="url(#mascotGrad)"/>
      <circle cx="28" cy="117" r="9" fill="url(#mascotGrad)"/>
      <rect x="17" y="113" width="7" height="18" rx="3.5" fill="url(#mascotGrad)" transform="rotate(-26 20.5 122)"/>
      <rect x="24.5" y="115" width="7" height="20" rx="3.5" fill="url(#mascotGrad)"/>
      <rect x="32" y="113" width="7" height="18" rx="3.5" fill="url(#mascotGrad)" transform="rotate(26 35.5 122)"/>
    </g>
    <g class="mascot-arm-wave" style="transform-origin:84px 84px">
      <ellipse cx="82" cy="80" rx="12" ry="9" fill="url(#mascotGrad)"/>
      <rect x="84" y="80" width="16" height="34" rx="8" fill="url(#mascotGrad)"/>
      <g transform="rotate(-18 92 112)">
        <circle cx="92" cy="117" r="9" fill="url(#mascotGrad)"/>
        <path d="M83 111 Q76 119 84 127" stroke="url(#mascotGrad)" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M92 109 Q93 121 92 131" stroke="url(#mascotGrad)" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M101 111 Q108 119 100 127" stroke="url(#mascotGrad)" stroke-width="7" fill="none" stroke-linecap="round"/>
      </g>
    </g>
  </symbol>
</svg>

<div class="mascot-chat">
  <div id="mascot-intro-bubble" class="mascot-intro-bubble">${t.goodChoice}</div>
  <a id="mascot-toggle" class="mascot-toggle" aria-label="${t.contact}" href="https://wa.me/${WHATSAPP}?text=${waText}" target="_blank" rel="noopener">
    <svg class="mascot-svg" viewBox="0 0 120 150"><use href="#mascot-icon"></use></svg>
    <span class="mascot-exhaust"><span class="mascot-puff"></span><span class="mascot-puff"></span><span class="mascot-puff"></span><span class="mascot-puff"></span></span>
    <span class="mascot-ping"></span>
  </a>
</div>
<script>
(function(){
  var key = 'roomist_mascot_' + ${JSON.stringify(pub.slug)};
  try{ if(sessionStorage.getItem(key)) return; sessionStorage.setItem(key,'1'); }catch(e){}
  var toggle = document.getElementById('mascot-toggle');
  var bubble = document.getElementById('mascot-intro-bubble');
  if(!toggle || !bubble) return;
  setTimeout(function(){
    toggle.classList.add('mascot-intro-zoom');
    var waveArm = document.querySelector('.mascot-arm-wave');
    var restArm = document.querySelector('.mascot-arm-left');
    if(waveArm && restArm && waveArm.animate){
      restArm.style.animation = 'none';
      restArm.style.transform = 'rotate(0deg)';
      waveArm.style.animation = 'none';
      var wave = waveArm.animate([
        { transform: 'rotate(0deg)', offset: 0 },
        { transform: 'rotate(0deg)', offset: 0.42 },
        { transform: 'rotate(-162deg)', offset: 0.48 },
        { transform: 'rotate(-132deg)', offset: 0.54 },
        { transform: 'rotate(-166deg)', offset: 0.60 },
        { transform: 'rotate(-136deg)', offset: 0.66 },
        { transform: 'rotate(-162deg)', offset: 0.72 },
        { transform: 'rotate(-146deg)', offset: 0.78 },
        { transform: 'rotate(-154deg)', offset: 0.84 },
        { transform: 'rotate(0deg)', offset: 0.90 },
        { transform: 'rotate(0deg)', offset: 1 },
      ], { duration: 4000, easing: 'ease-in-out' });
      wave.onfinish = function(){
        waveArm.style.animation = '';
        waveArm.style.transform = '';
        restArm.style.animation = '';
        restArm.style.transform = '';
      };
    }
    setTimeout(function(){ bubble.classList.add('show'); }, 1900);
    setTimeout(function(){ bubble.classList.remove('show'); }, 7200);
    setTimeout(function(){ toggle.classList.remove('mascot-intro-zoom'); }, 4000);
  }, 900);
})();
</script>

<div class="lightbox" id="lightbox" onclick="if(event.target===this)closeLightbox()">
  <button class="lightbox-close" onclick="closeLightbox()"><i class="fa-solid fa-xmark"></i></button>
  <button class="lightbox-nav lightbox-prev" onclick="lightboxStep(-1)"><i class="fa-solid fa-chevron-left"></i></button>
  <img id="lightbox-img" src="" alt="${escapeHtml(pub.title)}">
  <button class="lightbox-nav lightbox-next" onclick="lightboxStep(1)"><i class="fa-solid fa-chevron-right"></i></button>
  <div class="lightbox-count" id="lightbox-count"></div>
</div>
<script>
// Photos clicked in the gallery open here. Uses the full photo list (not
// just the few shown in the grid) so visitors can browse every photo even
// if a listing has more than fit on screen.
const LIGHTBOX_PHOTOS = ${JSON.stringify(galleryUrls)};
let lightboxIndex = 0;
function openLightbox(i){
  lightboxIndex = i;
  updateLightbox();
  document.getElementById('lightbox').classList.add('open');
}
function closeLightbox(){ document.getElementById('lightbox').classList.remove('open'); }
function lightboxStep(d){
  lightboxIndex = (lightboxIndex + d + LIGHTBOX_PHOTOS.length) % LIGHTBOX_PHOTOS.length;
  updateLightbox();
}
function updateLightbox(){
  document.getElementById('lightbox-img').src = LIGHTBOX_PHOTOS[lightboxIndex];
  document.getElementById('lightbox-count').textContent = (lightboxIndex+1) + ' / ' + LIGHTBOX_PHOTOS.length;
}
document.addEventListener('keydown', e=>{
  if(!document.getElementById('lightbox').classList.contains('open')) return;
  if(e.key==='Escape') closeLightbox();
  if(e.key==='ArrowRight') lightboxStep(1);
  if(e.key==='ArrowLeft') lightboxStep(-1);
});
</script>
</body>
</html>`;
}

exports.handler = async function (event) {
  const qs = event.queryStringParameters || {};
  const lang = ["ar", "en", "tr"].includes(qs.lang) ? qs.lang : "en";

  // Netlify's netlify.toml placeholder substitution in a redirect's `to`
  // query string (to = ".../listing-page?slug=:slug") was confirmed live
  // to NOT reach the function — event.queryStringParameters never contained
  // `slug` when requested through the /accommodation/:slug redirect, even
  // though `force = true` was set. event.path DOES correctly reflect the
  // original request path through that same redirect, so the slug is
  // derived from there instead, with qs.slug kept as a fallback for direct
  // function calls (e.g. from admin-listings.html's own fetches).
  const pathSlug = decodeURIComponent((event.path || "").replace(/^\/accommodation\/?/, ""));
  const slug = qs.slug || pathSlug;

  // Every response here explicitly opts out of caching — "changes reflected
  // correctly" when publishing/unpublishing/renting a listing is a hard
  // requirement and nothing here is expensive enough to need edge caching.
  const NO_STORE = {
    "Cache-Control": "no-store",
    "X-Frame-Options": "SAMEORIGIN",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  };

  if (!slug) {
    return { statusCode: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE }, body: page404(lang) };
  }

  const listings = await getAllListings();
  const listing = listings.find((l) => l.slug === slug);

  if (!listing) {
    // Not a listing slug — try it as a district slug ("sisli" → "Şişli")
    // before giving up, so /accommodation/:district gets its own real page.
    const district = DISTRICT_BY_SLUG[slug];
    if (district) {
      return { statusCode: 200, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE }, body: renderDistrictPage(district, lang, listings) };
    }
    return { statusCode: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE }, body: page404(lang) };
  }

  if (listing.status === "deleted") {
    return { statusCode: 410, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE }, body: page410(lang) };
  }

  // Anything not approved (draft, unpublished, and also an owner submission
  // that is still pending or was rejected) needs the admin's preview token.
  if (!isPubliclyVisible(listing)) {
    const secret = process.env.ACCOMMODATION_SESSION_SECRET;
    const previewPayload = secret ? verifyToken(qs.preview, secret) : null;
    const validPreview = previewPayload && previewPayload.listingId === listing.id;
    if (!validPreview) {
      return { statusCode: 404, headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE }, body: page404(lang) };
    }
    return {
      statusCode: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE },
      body: renderListing(listing, lang, qs.preview, listings),
    };
  }

  return {
    statusCode: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", ...NO_STORE },
    body: renderListing(listing, lang, null, listings),
  };
};

// Canonical reference for Istanbul's 39 official districts (ilçe) and the
// neighborhoods (mahalle) Roomist actually has/expects listings in.
//
// Why this exists: the "district" field used to be free text, so the same
// place ended up stored under several different strings (a real district
// like "Şişli" next to one of its own neighborhoods like "taksım", or the
// same neighborhood spelled two ways). This file is the single source of
// truth both the admin forms and the public site should read from, so a
// listing's location is always (district, neighborhood) picked from a
// fixed list — never typed free-hand.
//
// NEIGHBORHOODS lists are not exhaustive gazetteers; they only need to
// cover the neighborhoods Roomist actually lists rooms in today, plus a
// trailing "Other" so an admin is never blocked from saving a listing in a
// neighborhood that hasn't come up yet. Add to a district's list over time
// as new neighborhoods show up — don't invent one speculatively.

const DISTRICTS = [
  "Adalar", "Arnavutköy", "Ataşehir", "Avcılar", "Bağcılar", "Bahçelievler",
  "Bakırköy", "Başakşehir", "Bayrampaşa", "Beşiktaş", "Beykoz", "Beylikdüzü",
  "Beyoğlu", "Büyükçekmece", "Çatalca", "Çekmeköy", "Esenler", "Esenyurt",
  "Eyüpsultan", "Fatih", "Gaziosmanpaşa", "Güngören", "Kadıköy", "Kağıthane",
  "Kartal", "Küçükçekmece", "Maltepe", "Pendik", "Sancaktepe", "Sarıyer",
  "Silivri", "Sultanbeyli", "Sultangazi", "Şile", "Şişli", "Tuzla",
  "Ümraniye", "Üsküdar", "Zeytinburnu",
];

// Only districts Roomist currently has listings in need a neighborhood
// list yet; the rest default to ["Other"] until a listing shows up there.
const NEIGHBORHOODS = {
  "Avcılar": ["Şükrü Bey", "Mustafa Kemal", "Cihangir", "Gümüşpala", "Avcılar Merkez", "Other"],
  "Bahçelievler": ["Şirinevler", "Bahçelievler Merkez", "Other"],
  "Başakşehir": ["Kayaşehir", "Other"],
  "Beylikdüzü": ["Adnan Kahveci", "Other"],
  "Beyoğlu": ["Taksim", "Galata", "Other"],
  "Esenyurt": ["Cumhuriyet", "Haramidere", "Son Evler", "Ak Tower", "Asila Kent Residence", "Crystal Residence", "Innova", "Esenyurt Meydan", "Acun Kent", "Other"],
  "Fatih": ["Fındıkzade", "Aksaray", "Şehremini", "Other"],
  "Kadıköy": ["Yeldeğirmeni", "Other"],
  "Kağıthane": ["Çağlayan", "Harmantepe", "Other"],
  "Küçükçekmece": ["Sefaköy", "Other"],
  "Sarıyer": ["Ayazağa", "Other"],
  "Şişli": ["Osmanbey", "Mecidiyeköy", "Other"],
  "Üsküdar": ["Küplüce", "Burhaniye", "Other"],
  "Zeytinburnu": ["Cevizlibağ", "Sümer", "Other"],
};

function neighborhoodsFor(district) {
  return NEIGHBORHOODS[district] || ["Other"];
}

// One-time data-cleanup table: maps every raw "district" string that was
// ever typed into the old free-text field to its correct {district,
// neighborhood}. Used by the migration script only — new listings are
// created directly with a clean (district, neighborhood) pair via the
// dropdowns, so they never need this table.
const LEGACY_DISTRICT_MAP = {
  "Ataşehir": { district: "Ataşehir", neighborhood: null },
  "Avcılar": { district: "Avcılar", neighborhood: null },
  "Ayazağa": { district: "Sarıyer", neighborhood: "Ayazağa" },
  "Bahçelievler": { district: "Bahçelievler", neighborhood: null },
  "Bayrampaşa": { district: "Bayrampaşa", neighborhood: null },
  "Bağcılar": { district: "Bağcılar", neighborhood: null },
  "Başakşehir": { district: "Başakşehir", neighborhood: null },
  "Beykoz": { district: "Beykoz", neighborhood: null },
  "Beylikdüzü": { district: "Beylikdüzü", neighborhood: null },
  "Beyoğlu": { district: "Beyoğlu", neighborhood: null },
  "Beşiktaş": { district: "Beşiktaş", neighborhood: null },
  "Cevizlibağ": { district: "Zeytinburnu", neighborhood: "Cevizlibağ" },
  // Confirmed by the user 2026-12: "Cumhuriyet" in the old data means
  // Cumhuriyet Caddesi, Esenyurt's best-known street — not Beylikdüzü.
  "Cumhuriyet": { district: "Esenyurt", neighborhood: "Cumhuriyet" },
  "Esenler": { district: "Esenler", neighborhood: null },
  "Esenyurt": { district: "Esenyurt", neighborhood: null },
  "Eyüpsultan": { district: "Eyüpsultan", neighborhood: null },
  "Fatih": { district: "Fatih", neighborhood: null },
  "Findikzade": { district: "Fatih", neighborhood: "Fındıkzade" },
  "Gaziosmanpaşa": { district: "Gaziosmanpaşa", neighborhood: null },
  "Güngören": { district: "Güngören", neighborhood: null },
  "Kayaşehir": { district: "Başakşehir", neighborhood: "Kayaşehir" },
  "Kağıthane": { district: "Kağıthane", neighborhood: null },
  "Küçükçekmece": { district: "Küçükçekmece", neighborhood: null },
  "Küçükçekmece – Sefaköy, Istanbul": { district: "Küçükçekmece", neighborhood: "Sefaköy" },
  "Sefaköy, Küçükçekmece": { district: "Küçükçekmece", neighborhood: "Sefaköy" },
  "Pendik": { district: "Pendik", neighborhood: null },
  "Sancaktepe": { district: "Sancaktepe", neighborhood: null },
  "Yeldeğirmeni – Kadıköy": { district: "Kadıköy", neighborhood: "Yeldeğirmeni" },
  "Zeytinburnu": { district: "Zeytinburnu", neighborhood: null },
  "taksım": { district: "Beyoğlu", neighborhood: "Taksim" },
  "Çekmeköy": { district: "Çekmeköy", neighborhood: null },
  "Ümraniye": { district: "Ümraniye", neighborhood: null },
  "Üsküdar": { district: "Üsküdar", neighborhood: null },
  "Şirinevler": { district: "Bahçelievler", neighborhood: "Şirinevler" },
  "Şişli": { district: "Şişli", neighborhood: null },
};

module.exports = { DISTRICTS, NEIGHBORHOODS, neighborhoodsFor, LEGACY_DISTRICT_MAP };

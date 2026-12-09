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

// Full neighborhood (mahalle) list per district — sourced from the
// official administrative neighborhood list (Wikipedia "List of
// neighbourhoods of Istanbul", cross-checked against prior listing data),
// plus a handful of widely-used informal/landmark names real tenants
// actually search by (e.g. "Taksim", "Osmanbey", building names in
// Esenyurt) that aren't official mahalle but are still how people refer to
// the area. "Other" stays as a last-resort catch-all for anything missed.
// Kept duplicated in admin-listings.html and list-your-place.html — see
// the comment at the top of this file.
const NEIGHBORHOODS = {
  "Adalar": ["Büyükada (Maden)", "Büyükada (Nizam)", "Heybeliada", "Burgazada", "Kınalıada", "Other"],
  "Arnavutköy": ["Arnavutköy Merkez", "Anadolu", "Atatürk", "Bahşayış", "Boğazköy Merkez", "Boğazköy Atatürk", "Boğazköy İstiklal", "Bolluca", "Deliklikaya", "Dursunköy", "Durusu Cami", "Durusu Zafer", "Hastane", "İstasyon", "Sazlıbosna", "Nakkaş", "Karlıbayır", "Haraççı", "Hicret", "Mavigöl", "Nenehatun", "Ömerli", "Taşoluk", "Yeşilbayır", "Other"],
  "Ataşehir": ["Aşıkveysel", "Atatürk", "Barbaros", "Esatpaşa", "Ferhatpaşa", "Fetih", "İçerenköy", "İnönü", "Kayışdağı", "Küçükbakkalköy", "Mevlana", "Mimarsinan", "Mustafa Kemal", "Örnek", "Yeniçamlıca", "Yenişehir", "Yenisahra", "Other"],
  "Avcılar": ["Merkez", "Ambarlı", "Cihangir", "Denizköşkler", "Firuzköy", "Gümüşpala", "Mustafa Kemal Paşa", "Tahtakale", "Üniversite", "Yeşilkent", "Şükrü Bey", "Other"],
  "Bağcılar": ["Merkez", "Bağlar", "Barbaros", "Çınar", "Demirkapı", "Evren", "Fatih", "Fevzi Çakmak", "Göztepe", "Güneşli", "Hürriyet", "İnönü", "Kâzım Karabekir", "Kemalpaşa", "Kirazlı", "Mahmutbey", "Sancaktepe", "Yavuzselim", "Yenigün", "Yenimahalle", "Yıldıztepe", "Yüzyıl", "Other"],
  "Bahçelievler": ["Bahçelievler", "Cumhuriyet", "Çobançeşme", "Fevzi Çakmak", "Hürriyet", "Kocasinan", "Siyavuşpaşa", "Soğanlı", "Şirinevler", "Yenibosna", "Zafer", "Other"],
  "Bakırköy": ["Ataköy 1. Kısım", "Ataköy 2-5-6. Kısım", "Ataköy 3-4-11. Kısım", "Ataköy 7-8-9-10. Kısım", "Basınköy", "Cevizlik", "Kartaltepe", "Osmaniye", "Sakızağacı", "Şenlikköy", "Yenimahalle", "Yeşilköy", "Yeşilyurt", "Zeytinlik", "Zuhuratbaba", "Other"],
  "Başakşehir": ["Başakşehir", "Altınşehir", "Bahçeşehir 1. Kısım", "Bahçeşehir 2. Kısım", "Başak", "Güvercintepe", "Kayabaşı", "Kayaşehir", "Şahintepe", "Ziya Gökalp", "Other"],
  "Bayrampaşa": ["Orta", "Altıntepsi", "Cevatpaşa", "İsmetpaşa", "Kartaltepe", "Kocatepe", "Muratpaşa", "Terazidere", "Vatan", "Yenidoğan", "Yıldırım", "Other"],
  "Beşiktaş": ["Levent", "Abbasağa", "Akatlar", "Arnavutköy", "Balmumcu", "Bebek", "Cihannüma", "Dikilitaş", "Etiler", "Gayrettepe", "Konaklar", "Kuruçeşme", "Kültür", "Levazım", "Mecidiye", "Muradiye", "Nisbetiye", "Ortaköy", "Sinanpaşa", "Türkali", "Ulus", "Vişnezade", "Yıldız", "Other"],
  "Beykoz": ["Merkez", "Acarlar", "Anadoluhisarı", "Anadolukavağı", "Baklacı", "Çamlıbahçe", "Çengeldere", "Çiftlik", "Çiğdem", "Çubuklu", "Fatih", "Göksu", "Göztepe", "Gümüşsuyu", "İncirköy", "Kanlıca", "Kavacık", "Ortaçeşme", "Paşabahçe", "Rüzgarlıbahçe", "Soğuksu", "Tokatköy", "Yalıköy", "Yavuz Selim", "Yenimahalle", "Other"],
  "Beylikdüzü": ["Cumhuriyet", "Adnan Kahveci", "Barış", "Büyükşehir", "Dereağzı", "Gürpınar", "Kavaklı", "Marmara", "Sahil", "Yakuplu", "Other"],
  "Beyoğlu": ["Taksim", "Galata", "Cihangir", "Arapcami", "Asmalımescit", "Bedrettin", "Bereketzade", "Bostan", "Bülbül", "Camiikebir", "Çatmamescit", "Çukur", "Emekyemez", "Evliya Çelebi", "Fetihtepe", "Firuzağa", "Gümüşsuyu", "Hacıahmet", "Hacımimi", "Halıcıoğlu", "Hüseyinağa", "İstiklal", "Kadı Mehmet Efendi", "Kamerhatun", "Kalyoncukulluğu", "Kaptanpaşa", "Katip Mustafa Çelebi", "Keçecipiri", "Kemankeş Kara Mustafa Paşa", "Kılıçalipaşa", "Kocatepe", "Kulaksız", "Kuloğlu", "Küçükpiyale", "Müeyyetzade", "Ömeravni", "Örnektepe", "Piripaşa", "Piyalepaşa", "Pürtelaş", "Sururi", "Sütlüce", "Şahkulu", "Şehit Muhtar", "Tomtom", "Yahya Kahya", "Yenişehir", "Other"],
  "Büyükçekmece": ["Merkez", "19 Mayıs", "Ahmediye", "Alkent", "Atatürk", "Bahçelievler", "Batıköy", "Celaliye", "Cumhuriyet", "Çakmaklı", "Dizdariye", "Fatih", "Güzelce", "Hürriyet", "Kamiloba", "Karaağaç", "Kumburgaz Merkez", "Mimarsinan", "Muratbey", "Muratçeşme", "Pınartepe", "Türkoba", "Ulus", "Yenimahalle", "Other"],
  "Çatalca": ["Merkez", "Binkılıç", "Çakıl", "Çiftlikköy", "Fatih", "Ferhatpaşa", "İzettin", "Kaleiçi", "Karacaköy", "Ovayenice", "Other"],
  "Çekmeköy": ["Merkez", "Alemdağ", "Aydınlar", "Cumhuriyet", "Çamlık", "Çatalmeşe", "Ekşioğlu", "Güngören", "Hamidiye", "Kirazlıdere", "Mehmet Akif", "Mimar Sinan", "Nişantepe", "Ömerli", "Soğukpınar", "Sultançiftliği", "Taşdelen", "Other"],
  "Esenler": ["Menderes", "Birlik", "Çiftehavuzlar", "Davutpaşa", "Fatih", "Fevzi Çakmak", "Havaalanı", "Kâzım Karabekir", "Kemer", "Mimarsinan", "Namık Kemal", "Nenehatun", "Oruçreis", "Tuna", "Turgutreis", "Yavuz Selim", "Other"],
  "Esenyurt": ["Merkez", "Cumhuriyet", "Haramidere (Güzelyurt)", "Esenyurt Meydan", "Ardıçlıevler", "Atatürk", "Çakmaklı", "Esenkent", "Fatih", "İncirtepe", "İnönü", "İstiklal", "Mehterçeşme", "Namik Kemal", "Örnek", "Pınar", "Saadetdere", "Sanayii", "Talatpasa", "Yenikent", "Yeşilkent", "Son Evler", "Ak Tower", "Asila Kent Residence", "Crystal Residence", "Innova", "Acun Kent", "Other"],
  "Eyüpsultan": ["Merkez", "Alibeyköy", "Akşemsettin", "Çırçır", "Defterdar", "Düğmeciler", "Emniyettepe", "Esentepe", "Göktürk", "Güzeltepe", "İslambey", "Karadolap", "Mimarsinan", "Mithatpaşa", "Nişanca", "Rami Cuma", "Rami Yeni", "Sakarya Mahallesi", "Silahtarağa", "Topçular", "Yeşilpınar", "Other"],
  "Fatih": ["Fındıkzade", "Aksaray", "Şehremini", "Molla Gürani", "Akşemsettin", "Alemdar", "Ali Kuşçu", "Atikali", "Ayvansaray", "Balabanağa", "Balat", "Beyazıt", "Binbirdirek", "Cankurtaran", "Cerrahpaşa", "Cibali", "Demirtaş", "Derviş Ali", "Eminsinan", "Hasekisultan", "Hırkaişerif", "Hobyar", "Hoca Giyasettin", "Hocapaşa", "İskenderpaşa", "Kalenderhane", "Karagümrük", "Katip Kasım", "Kemalpaşa", "Kocamustafapaşa", "Küçükayasofya", "Mercan", "Mesihpaşa", "Mevlanakapı", "Mimar Hayrettin", "Mimar Kemalettin", "Mollafenari", "Mollahüsrev", "Muhsinehatun", "Nişanca", "Rüstempaşa", "Saraçishak", "Sarıdemir", "Seyyid Ömer", "Silivrikapı", "Sultanahmet", "Sururi", "Süleymaniye", "Sümbülefendi", "Şehsuvarbey", "Tahtakale", "Tayahatun", "Topkapı", "Yavuzsinan", "Yavuz Sultan Selim", "Yedikule", "Zeyrek", "Other"],
  "Gaziosmanpaşa": ["Merkez", "Bağlarbaşı", "Barbaros Hayrettin Paşa", "Fevzi Çakmak", "Hürriyet", "Karadeniz", "Karayolları", "Karlıtepe", "Kâzım Karabekir", "Mevlana", "Pazariçi", "Sarıgöl", "Şemsipaşa", "Yenidoğan", "Yenimahalle", "Yıldıztabya", "Other"],
  "Güngören": ["Merkez", "Akıncılar", "Abdurrahman Nafiz Gürman", "Gençosman", "Güneştepe", "Güven", "Haznedar", "Mareşal Fevzi Çakmak", "Mehmet Nezih Özmen", "Sanayi", "Tozkoparan", "Other"],
  "Kadıköy": ["Yeldeğirmeni", "19 Mayıs", "Acıbadem", "Bostancı", "Caddebostan", "Caferağa", "Dumlupınar", "Eğitim", "Erenköy", "Fenerbahçe", "Feneryolu", "Fikirtepe", "Göztepe", "Hasanpaşa", "Koşuyolu", "Kozyatağı", "Merdivenköy", "Osmanağa", "Rasimpaşa", "Sahrayıcedid", "Suadiye", "Zühtüpaşa", "Other"],
  "Kağıthane": ["Çağlayan", "Harmantepe", "Merkez", "Çeliktepe", "Gültepe", "Emniyet", "Gürsel", "Hamidiye", "Hürriyet", "Mehmet Akif Ersoy", "Nurtepe", "Ortabayır", "Sanayi", "Seyrantepe", "Şirintepe", "Talatpaşa", "Telsizler", "Yahya Kemal", "Yeşilce", "Other"],
  "Kartal": ["Atalar", "Cevizli", "Cumhuriyet", "Çavuşoğlu", "Esentepe", "Gümüşpınar", "Hürriyet", "Karlıktepe", "Kordonboyu", "Orhantepe", "Ortamahalle", "Petrol-İş", "Soğanlık", "Topselvi", "Uğur Mumcu", "Yakacık Çarşı", "Yakacık Yeni", "Yalı", "Yukarımahalle", "Yunus", "Other"],
  "Küçükçekmece": ["Sefaköy", "Atakent", "Atatürk", "Beşyol", "Cennet", "Cumhuriyet", "Fatih", "Fevzi Çakmak", "Gültepe", "Halkalı", "İnönü", "İstasyon", "Kanarya", "Kartaltepe", "Kemalpaşa", "Mehmet Akif", "Söğütlüçeşme", "Sultanmurat", "Tevfikbey", "Yarımburgaz", "Yenimahalle", "Yeşilova", "Other"],
  "Maltepe": ["Altayçeşme", "Altıntepe", "Aydınevler", "Bağlarbaşı", "Başıbüyük", "Büyükbakkalköy", "Cevizli", "Çınar", "Esenkent", "Feyzullah", "Fındıklı", "Girne", "Gülensu", "Gülsuyu", "İdealtepe", "Küçükyalı", "Yalı", "Zümrütevler", "Other"],
  "Pendik": ["Kurtköy", "Ahmet Yesevi", "Bahçelievler", "Batı", "Çamçeşme", "Çamlık", "Çınardere", "Doğu", "Dumlupınar", "Ertuğrulgazi", "Esenler", "Esenyalı", "Fatih", "Fevzi Çakmak", "Güllübağlar", "Güzelyalı", "Harmandere", "Kavakpınar", "Kaynarca", "Orhangazi", "Orta", "Ramazanoğlu", "Sanayi", "Sapanbağları", "Sülüntepe", "Şeyhli", "Velibaba", "Yayalar", "Yenimahalle", "Yenişehir", "Yeşilbağlar", "Other"],
  "Sancaktepe": ["Merkez", "Abdurrahmangazi", "Akpınar", "Atatürk", "Emek", "Eyüpsultan", "Fatih", "Hilal", "İnönü", "Kemal Türkler", "Meclis", "Merve", "Mevlana", "Osmangazi", "Safa", "Sarıgazi", "Veysel Karani", "Yenidoğan", "Yunus Emre", "Other"],
  "Sarıyer": ["Ayazağa", "Maslak", "İstinye", "Tarabya", "Yeniköy", "Emirgân", "Baltalimanı", "Bahçeköy", "Bahçeköy Kemer", "Bahçeköy Yenimahalle", "Büyükdere", "Cumhuriyet", "Çayırbaşı", "Darüşşafaka", "Derbent", "Fatih Sultan Mehmet", "Ferahevler", "Huzur", "Kâzım Karabekir", "Kireçburnu", "Kocataş", "Maden", "Pınar", "Poligon", "PTT Evleri", "Reşitpaşa", "Rumelihisarı", "Rumelikavağı", "Merkez", "Yenimahalle", "Other"],
  "Silivri": ["Merkez", "Alibey", "Alipaşa", "Büyük Çavuşlu", "Cumhuriyet", "Çanta Fatih", "Çanta Mimarsinan", "Değirmenköy İsmetpaşa", "Değirmenköy Fevzipaşa", "Fatih", "Gazitepe", "Gümüşyaka", "Kadıköy", "Kavaklı Hürriyet", "Kavaklı Cumhuriyet", "Küçük Kılıçlı", "Mimarsinan", "Ortaköy", "Piri Mehmet Paşa", "Selimpaşa", "Semizkumlar", "Yeni Mahalle", "Yolçatı", "Other"],
  "Sultanbeyli": ["Merkez", "Abdurrahmangazi", "Adil", "Ahmet Yesevi", "Akşemsettin", "Battalgazi", "Fatih", "Hamidiye", "Hasanpaşa", "Mecidiye", "Mehmet Akif", "Mimarsinan", "Necip Fazıl", "Orhangazi", "Turgutreis", "Yavuz Selim", "Other"],
  "Sultangazi": ["Merkez", "50. Yıl", "75. Yıl", "Cebeci", "Cumhuriyet", "Esentepe", "Eski Habibler", "Gazi", "Habibler", "İsmetpaşa", "Malkoçoğlu", "Sultançiftliği", "Uğur Mumcu", "Yayla", "Yunusemre", "Zübeydehanım", "Other"],
  "Şile": ["Merkez", "Ağva", "Balibey", "Çavuş", "Hacıkasım", "Kumbaba", "Other"],
  "Şişli": ["Osmanbey", "Mecidiyeköy", "19 Mayıs", "Bozkurt", "Cumhuriyet", "Duatepe", "Ergenekon", "Esentepe", "Eskişehir", "Feriköy", "Fulya", "Gülbahar", "Halaskargazi", "Halide Edip Adıvar", "Halil Rıfat Paşa", "Harbiye", "İnönü", "İzzetpaşa", "Kaptanpaşa", "Kuştepe", "Mahmut Şevket Paşa", "Merkez", "Meşrutiyet", "Paşa", "Teşvikiye", "Yayla", "Other"],
  "Tuzla": ["Merkez", "Anadolu", "Aydınlı", "Aydıntepe", "Cami", "Evliya Çelebi", "Fatih", "Fırat", "İçmeler", "İstasyon", "Mescit", "Mimarsinan", "Orhanlı", "Orta", "Postane", "Şifa", "Tepeören", "Yayla", "Other"],
  "Ümraniye": ["Altınşehir", "Merkez", "Adem Yavuz", "Armağanevler", "Aşağıdudullu", "Atakent", "Atatürk", "Cemil Meriç", "Çakmak", "Çamlık", "Dumlupınar", "Elmalıkent", "Esenevler", "Esenşehir", "Fatih Sultan Mehmet", "Hekimbaşı", "Huzur", "Ihlamurkuyu", "İnkılap", "İstiklal", "Kâzım Karabekir", "Mehmet Akif", "Madenler", "Namık Kemal", "Necip Fazıl", "Parseller", "Saray", "Site", "Şerifali", "Tantavi", "Tatlısu", "Tepeüstü", "Topağacı", "Yamanevler", "Yeni Sanayi", "Yukarıdudullu", "Other"],
  "Üsküdar": ["Küplüce", "Burhaniye", "Merkez", "Acıbadem", "Ahmediye", "Altunizade", "Aziz Mahmud Hüdayi", "Bahçelievler", "Barbaros", "Beylerbeyi", "Bulgurlu", "Cumhuriyet", "Çengelköy", "Ferah", "Güzeltepe", "İcadiye", "Kandilli", "Kirazlıtepe", "Kısıklı", "Kuleli", "Kuzguncuk", "Küçük Çamlıca", "Küçüksu", "Mehmet Akif Ersoy", "Mimar Sinan", "Murat Reis", "Salacak", "Selami Ali", "Selimiye", "Sultantepe", "Ünalan", "Valide-i Atik", "Yavuztürk", "Zeynep Kamil", "Other"],
  "Zeytinburnu": ["Cevizlibağ", "Sümer", "Merkezefendi", "Beştelsiz", "Çırpıcı", "Gökalp", "Kazlıçeşme", "Maltepe", "Nuripaşa", "Seyitnizam", "Telsiz", "Veliefendi", "Yenidoğan", "Yeşiltepe", "Other"],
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

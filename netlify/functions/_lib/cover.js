// The one place that decides which picture represents a listing. The listing
// page, its link preview (og:image), the cards and the admin thumbnails all
// use this, so they can never disagree.
//
// Order:
//   1. The photo the admin marked as cover (listing.cover).
//   2. A reviewed pick from cover-picks.json, only while the automatic choice
//      would be wrong (no photos, first photo is a bathroom/kitchen/etc, or
//      the admin ticked "cover from video").
//   3. A video still, if the admin ticked "cover from video".
//   4. The first photo that is not a known bathroom/kitchen/corridor.
//   5. A video still, then the first photo.
const PICKS = require("./cover-picks.json");

const UNFIT = new Set(PICKS.unfit || []);
const PHOTO_ENDPOINT = "/.netlify/functions/accommodation-listings?photo=";

function photoPath(key) {
  return PHOTO_ENDPOINT + encodeURIComponent(key);
}

function videoStill(listing) {
  for (const u of (listing && listing.videoUrls) || []) {
    const drive = String(u).match(/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w1200`;
    const yt = String(u).match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    if (yt) return `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg`;
  }
  return "";
}

// A pick is either a photo key of this listing or a still saved in the site
// (a frame taken from this listing's own video, or a trimmed copy of its own
// photo). Anything that no longer belongs to the listing is ignored.
function usablePick(listing, photos) {
  const pick = (PICKS.byListing || {})[listing.id];
  if (!pick) return "";
  if (pick.startsWith("photo:")) return photos.includes(pick) ? pick : "";
  return pick.startsWith("/roomist-covers/") ? pick : "";
}

// Returns { key, url }: key is set when the cover is one of the listing's
// photos; url is a site-relative or https address ("" if there is no media).
function resolveCover(listing) {
  const photos = (listing && listing.photos) || [];
  const asPhoto = (key) => ({ key, url: photoPath(key) });
  const asImage = (url) => ({ key: "", url });

  if (listing.cover && photos.includes(listing.cover)) return asPhoto(listing.cover);

  const pick = usablePick(listing, photos);
  if (pick && (!photos.length || UNFIT.has(photos[0]) || listing.coverVideo)) {
    return pick.startsWith("photo:") ? asPhoto(pick) : asImage(pick);
  }

  const still = videoStill(listing);
  if (listing.coverVideo && still) return asImage(still);

  const good = photos.find((k) => !UNFIT.has(k));
  if (good) return asPhoto(good);
  if (still) return asImage(still);
  return photos.length ? asPhoto(photos[0]) : asImage("");
}

module.exports = { resolveCover, videoStill, photoPath };

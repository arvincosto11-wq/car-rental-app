// The homepage's photographs and videos, in client/public/landing/, with
// who took them. Copied from design/landing-real/media/ with the same file
// names; CREDITS.md beside them is the source for every credit here.
//
// THE VEHICLE PHOTOS SHOW A TYPE, NOT OUR VEHICLE. They are stock photos,
// used on the search card and where a vehicle has no photo of its own.
// Wherever one stands in for a real vehicle the page says so.
//
// The search card shows the model we actually rent in each type: the same
// photos as the vehicles themselves, in client/public/vehicles/ (credits in
// the CREDITS.md beside them). The older landing photos, a CR-V, a
// Wrangler and a delivery scooter, showed vehicles we do not rent; only the
// Honda sedan is still used, for Coupe, which has no vehicle of its own.

const BASE = '/landing';
const VEHICLES = '/vehicles';
const baseOf = (name) => (PHOTOS[name] && PHOTOS[name].vehicle ? VEHICLES : BASE);

// srcset for a photo that comes in -1200 and -2400 widths.
export const srcSet = (name) => `${baseOf(name)}/${name}-1200.jpg 1200w, ${baseOf(name)}/${name}-2400.jpg 2400w`;
export const src = (name) => `${baseOf(name)}/${name}-1200.jpg`;

// The 720 file on phones, the 1080 file everywhere else. Read once, when
// the section mounts: a video that swaps source when somebody rotates a
// tablet starts again from nothing.
export const videoSrc = (name) => {
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
  return `${BASE}/${name}-${narrow ? 720 : 1080}.mp4`;
};
export const poster = (name) => `${BASE}/${name}-poster.jpg`;

const UTM = '?utm_source=rentdrive&utm_medium=referral';
export const UNSPLASH = `https://unsplash.com/${UTM}`;

// Each photo: what it shows (the alt text) and who took it.
export const PHOTOS = {
  sedan: { alt: 'A grey Honda on a foggy road', by: 'TopSphere Media', handle: 'zvessels55' },
  suv: { alt: 'A silver Honda CR-V parked by the water', by: 'Kushan Pancholi', handle: 'kushan_1997' },
  wr: { alt: 'A white Jeep Wrangler in Monument Valley, Arizona', by: 'Alain Gehri', handle: 'alainpictures' },
  moto: { alt: 'A scooter parked by the road', by: 'UAVWRIGHT Productions', handle: 'uavwright' },
  flg: { alt: 'Pine forest below the San Francisco Peaks near Flagstaff', by: 'Jim Witkowski', handle: 'jcw' },
  phx: { alt: 'Empty two-lane road through Joshua trees on Highway 93', by: 'Tyke Jones', handle: 'tykejones' },
  tuc: { alt: 'Straight road under a wide sky on the way to Tucson', by: 'Ysmay Walsh', handle: 'ysmay' },
  cta: { alt: 'A road running toward the rock towers of Monument Valley', by: 'Fabrizio Coco', handle: 'fabcoco' },
  corolla: { alt: 'A white Toyota Corolla by the sea', by: 'Bestami Sarıkaya', handle: 'bbestamis', vehicle: true },
  civic: { alt: 'A grey Honda Civic hatchback on a foggy road', by: 'TopSphere Media', handle: 'zvessels55', vehicle: true },
  rav4: { alt: 'A silver Toyota RAV4', by: 'Krish Parmar', handle: 'photosbykrishp', vehicle: true },
  pacifica: { alt: 'A silver Chrysler Pacifica minivan, from behind', by: 'Isaac Martin', handle: 'isaacmartin', vehicle: true },
  f150: { alt: 'A blue Ford F-150 pickup truck', by: 'Caleb White', handle: 'caleb_white', vehicle: true },
  streetglide: { alt: 'A Harley-Davidson Street Glide touring motorcycle at sunset', by: 'amanda cropper', handle: 'amanda_made', vehicle: true },
};
export const profile = (handle) => `https://unsplash.com/@${handle}${UTM}`;

// Which photo stands for a category: the model we rent in it. "Any
// vehicle" is the SUV, as before.
const PHOTO_FOR_CATEGORY = {
  Sedan: 'corolla',
  Hatchback: 'civic',
  Coupe: 'sedan',
  SUV: 'rav4',
  Van: 'pacifica',
  Truck: 'f150',
  Motorcycle: 'streetglide',
};
export const typePhotoFor = (category) => PHOTO_FOR_CATEGORY[category] || 'rav4';
export const TYPE_PHOTOS = ['rav4', 'corolla', 'civic', 'pacifica', 'f150', 'streetglide', 'sedan'];

// The homepage's photographs and videos, in client/public/landing/, with
// who took them. Copied from design/landing-real/media/ with the same file
// names; CREDITS.md beside them is the source for every credit here.
//
// THE VEHICLE PHOTOS SHOW A TYPE, NOT OUR VEHICLE. They are stock photos
// of a sedan, an SUV, a Wrangler and a scooter, used where a vehicle has no
// photo of its own and on the search card. Wherever one stands in for a
// real vehicle the page says so. Replace them when the real vehicles have
// been photographed.

const BASE = '/landing';

// srcset for a photo that comes in -1200 and -2400 widths.
export const srcSet = (name) => `${BASE}/${name}-1200.jpg 1200w, ${BASE}/${name}-2400.jpg 2400w`;
export const src = (name) => `${BASE}/${name}-1200.jpg`;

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
};
export const profile = (handle) => `https://unsplash.com/@${handle}${UTM}`;

// Which type photo stands for a category, from the brief: the small and
// the low are the sedan, the tall and boxy the SUV, the truck the
// Wrangler, the motorcycle the scooter, and "any vehicle" the SUV.
const PHOTO_FOR_CATEGORY = {
  Sedan: 'sedan',
  Hatchback: 'sedan',
  Coupe: 'sedan',
  SUV: 'suv',
  Van: 'suv',
  Truck: 'wr',
  Motorcycle: 'moto',
};
export const typePhotoFor = (category) => PHOTO_FOR_CATEGORY[category] || 'suv';
export const TYPE_PHOTOS = ['sedan', 'suv', 'wr', 'moto'];

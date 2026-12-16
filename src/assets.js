export const PLATE_KEYS = [
  '01_kitchen_dishes',
  '02_brain_dopamine',
  '03_synapse_macro',
  '04_cluttered_room',
  '05_clean_kitchen',
  '06_grey_matter_scan',
  '07_couch_scrolling',
  '08_folding_laundry',
  '09_garden_moments',
];

const EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

function tryLoadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadAllPlates() {
  const plates = {};
  await Promise.all(
    PLATE_KEYS.map(async (key) => {
      for (const ext of EXTS) {
        const img = await tryLoadImage(`./assets/plates/${key}${ext}`);
        if (img && img.naturalWidth > 0) {
          plates[key] = img;
          return;
        }
      }
      plates[key] = null;
    })
  );
  return plates;
}

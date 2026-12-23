/**
 * Photo Desk: deterministic, offline review state. All listings and issue labels
 * are synthetic. Confirm means the seller reviewed a proposed change, not that
 * an external moderation system accepted it.
 */
export const MAX_BYTES = 10 * 1024 * 1024;
export const MIN_PIXELS = 800;
export const ALLOWED_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

const crop = {
  code: 'frame-crop', severity: 'blocking', title: 'Product is cut off',
  detail: 'The left edge of the lamp is outside the frame. The main photo should show the entire product.',
  guidance: 'Keep the full silhouette inside the image with breathing room on every side.',
  replacement: 'assets/lamp-main-fixed.svg', replacementAlt: 'Synthetic illustration of the full desk lamp centered with space around it.'
};
const lighting = {
  code: 'dark-detail', severity: 'review', title: 'Detail is hard to see',
  detail: 'The shade and switch blend into the dark background in this sample.',
  guidance: 'Use an evenly lit image so the product details are distinguishable.',
  replacement: 'assets/lamp-detail-fixed.svg', replacementAlt: 'Synthetic illustration of a lamp shade and switch under even light.'
};
const background = {
  code: 'busy-background', severity: 'blocking', title: 'Distracting background',
  detail: 'The decorative objects next to the pour-over make it unclear which product the listing includes.',
  guidance: 'Use a simpler background and keep the item visually separate from unrelated objects.',
  replacement: 'assets/pour-main-fixed.svg', replacementAlt: 'Synthetic illustration of a ceramic pour-over isolated on a neutral table.'
};
const makePhoto = (id, label, src, alt, issue = null) => ({
  id, label, src, alt, issue, status: issue ? 'needs-review' : 'clear', previous: null, replacementKind: null
});
const makeListing = (id, title, code, photos) => ({ id, title, code, photos });

export function createInitialState() {
  const listings = [
    makeListing('field-lamp', 'Field desk lamp', 'LD-018', [
      makePhoto('lamp-main', 'Main photo', 'assets/lamp-main.svg', 'Synthetic illustration of a desk lamp partially cropped at the left edge.', crop),
      makePhoto('lamp-detail', 'Detail photo', 'assets/lamp-detail.svg', 'Synthetic illustration of the shade and switch against a dark background.', lighting),
      makePhoto('lamp-angle', 'Alternate angle', 'assets/lamp-angle.svg', 'Synthetic illustration of the desk lamp viewed from an angle.')
    ]),
    makeListing('pour-over', 'Ceramic pour-over', 'CK-042', [
      makePhoto('pour-main', 'Main photo', 'assets/pour-main.svg', 'Synthetic illustration of ceramic coffee equipment surrounded by decorative objects.', background),
      makePhoto('pour-detail', 'Detail photo', 'assets/pour-detail.svg', 'Synthetic illustration of the glazed ceramic bowl on a neutral background.')
    ]),
    makeListing('weekender', 'Canvas weekender', 'BG-103', [
      makePhoto('bag-main', 'Main photo', 'assets/bag-main.svg', 'Synthetic illustration of a canvas travel bag on a neutral background.'),
      makePhoto('bag-detail', 'Detail photo', 'assets/bag-detail.svg', 'Synthetic illustration of the bag closure and handles.')
    ])
  ];
  return { listings, listingId: listings[0].id, photoId: listings[0].photos[0].id, filter: 'all', preview: null, error: '', notice: '' };
}

export const activeListing = state => state.listings.find(l => l.id === state.listingId) ?? null;
export const activePhoto = state => activeListing(state)?.photos.find(p => p.id === state.photoId) ?? null;
export const openCount = listing => listing.photos.filter(p => p.status === 'needs-review').length;
export function getStats(state) {
  const photos = state.listings.flatMap(l => l.photos);
  return {
    listings: state.listings.length,
    needsAttention: photos.filter(p => p.status === 'needs-review').length,
    reviewed: photos.filter(p => p.status === 'reviewed').length,
    clear: photos.filter(p => p.status === 'clear').length
  };
}
export function visibleListings(state) {
  if (state.filter === 'needs') return state.listings.filter(l => openCount(l) > 0);
  if (state.filter === 'clear') return state.listings.filter(l => openCount(l) === 0);
  return state.listings;
}

export function validateLocalMetadata({ type, size, width, height }) {
  if (!ALLOWED_TYPES.includes(type)) return 'Choose a JPEG, PNG or WebP image.';
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return 'Choose an image smaller than 10 MB.';
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < MIN_PIXELS || height < MIN_PIXELS) return 'Use an image at least 800 × 800 pixels for this demo.';
  return null;
}

function updatePhoto(state, transform) {
  return state.listings.map(listing => listing.id !== state.listingId ? listing : {
    ...listing,
    photos: listing.photos.map(photo => photo.id === state.photoId ? transform(photo) : photo)
  });
}
function selectPhoto(state, listingId, photoId) {
  if (state.preview && (listingId !== state.listingId || photoId !== state.photoId)) {
    return { ...state, notice: 'Finish or cancel the current preview before switching photos.' };
  }
  const listing = state.listings.find(l => l.id === listingId);
  if (!listing) return state;
  const photo = listing.photos.find(p => p.id === photoId) ?? listing.photos.find(p => p.status === 'needs-review') ?? listing.photos[0];
  return { ...state, listingId: listing.id, photoId: photo.id, error: '', notice: '' };
}

export function reduce(state, action) {
  const photo = activePhoto(state);
  switch (action.type) {
    case 'SELECT_LISTING':
      return selectPhoto(state, action.id);
    case 'SELECT_PHOTO':
      return selectPhoto(state, state.listingId, action.id);
    case 'FILTER': {
      if (!['all', 'needs', 'clear'].includes(action.value)) return state;
      if (state.preview) return { ...state, notice: 'Finish or cancel the current preview before filtering.' };
      const next = { ...state, filter: action.value, error: '', notice: '' };
      const items = visibleListings(next);
      if (items.some(l => l.id === state.listingId)) return next;
      if (!items.length) return { ...next, listingId: null, photoId: null };
      return { ...next, listingId: items[0].id, photoId: (items[0].photos.find(p => p.status === 'needs-review') ?? items[0].photos[0]).id };
    }
    case 'PREVIEW_DEMO':
      if (!photo?.issue || photo.status !== 'needs-review') return state;
      return { ...state, error: '', preview: { listingId: state.listingId, photoId: photo.id, src: photo.issue.replacement, alt: photo.issue.replacementAlt, kind: 'demo' }, notice: 'Replacement preview ready. Nothing has changed yet.' };
    case 'PREVIEW_LOCAL': {
      if (!photo?.issue || photo.status !== 'needs-review') return state;
      const error = validateLocalMetadata(action.metadata ?? {});
      if (error || typeof action.src !== 'string' || !action.src.startsWith('blob:')) return { ...state, error: error ?? 'No local image could be read.', notice: '' };
      return { ...state, error: '', preview: { listingId: state.listingId, photoId: photo.id, src: action.src, alt: 'Local replacement image selected for your review.', kind: 'local', width: action.metadata.width, height: action.metadata.height }, notice: 'Local preview ready. Check the guidance manually before confirming.' };
    }
    case 'FILE_ERROR':
      return { ...state, error: action.message || 'This image could not be opened. Choose another image and retry.', notice: '' };
    case 'CLEAR_ERROR':
      return { ...state, error: '', notice: '' };
    case 'CANCEL_PREVIEW':
      return { ...state, preview: null, error: '', notice: 'Preview cancelled. Your original photo is unchanged.' };
    case 'CONFIRM_PREVIEW':
      if (!photo || !state.preview || state.preview.listingId !== state.listingId || state.preview.photoId !== photo.id || photo.status !== 'needs-review') return state;
      return { ...state, listings: updatePhoto(state, p => ({
        ...p, previous: { src: p.src, alt: p.alt, status: p.status }, src: state.preview.src, alt: state.preview.alt,
        status: 'reviewed', replacementKind: state.preview.kind
      })), preview: null, error: '', notice: 'Replacement confirmed for this prototype. You can undo it.' };
    case 'UNDO':
      if (!photo || photo.status !== 'reviewed' || !photo.previous) return state;
      return { ...state, listings: updatePhoto(state, p => ({ ...p, ...p.previous, previous: null, replacementKind: null })), preview: null, error: '', notice: 'Original photo restored. Its guidance is available again.' };
    case 'NEXT_ISSUE': {
      if (state.preview) return { ...state, notice: 'Finish or cancel the current preview before continuing.' };
      const listing = activeListing(state);
      const nextPhoto = listing?.photos.find(p => p.status === 'needs-review');
      if (nextPhoto) return selectPhoto(state, listing.id, nextPhoto.id);
      const nextListing = state.listings.find(l => openCount(l));
      if (nextListing) return selectPhoto({ ...state, filter: 'needs' }, nextListing.id);
      return { ...state, filter: 'needs', listingId: null, photoId: null, error: '', notice: 'All sample guidance has been reviewed.' };
    }
    case 'RESET':
      return { ...createInitialState(), notice: 'Demo reset. All synthetic photos restored.' };
    default:
      return state;
  }
}

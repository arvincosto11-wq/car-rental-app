import { PHOTOS, profile, UNSPLASH } from './media';

// "Photo by <name> on Unsplash", linked the way Unsplash asks. Small and
// in the corner: it is owed, not a feature.
const PhotoCredit = ({ name, className = 'rr-pc' }) => {
  const p = PHOTOS[name];
  if (!p) return null;
  return (
    <p className={className}>
      Photo by <a href={profile(p.handle)} target="_blank" rel="noreferrer">{p.by}</a>
      {' '}on <a href={UNSPLASH} target="_blank" rel="noreferrer">Unsplash</a>
    </p>
  );
};

export default PhotoCredit;

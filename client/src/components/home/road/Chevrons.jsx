// Three chevrons that brighten in turn: "this way". Opacity only.
const Chevrons = () => (
  <span className="rr-chevs" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <svg key={i} viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
    ))}
  </span>
);

export default Chevrons;

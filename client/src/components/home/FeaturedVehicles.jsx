import { Link } from 'react-router-dom';
import { money } from '../../utils/money';
import { VehicleSvg } from './VehicleArt';
import { vehicleKindFor } from './homeRules';

// "Vehicles on the books": three vehicles from GET /cars/featured.
//
// The photograph sits on the cream stage when there is one. When there is
// not, the stage gets the drawing for that category instead of an empty
// box — the drawings are the design's own, and a gap where a picture
// should be reads as something broken.
//
// While the list is loading there are three skeleton cards the same size
// as the real ones, so the page does not jump when they arrive. If the list
// comes back empty, or fails, the whole section goes: a heading over
// nothing is worse than no heading.
//
// THE CARD LIFTS, THE VEHICLE MOVES. The reveal on scroll is on the
// wrapper around each card, never on the card itself. useReveal writes
// opacity and transform as inline styles, and an inline transform — even
// "none" — beats the stylesheet's :hover lift whatever its specificity, so
// the hover would silently stop working on every card that had been
// revealed. That happened elsewhere in this codebase once already.
const SHOWN = 3;

function Card({ car, delay }) {
  const name = `${car.brand} ${car.model}`;
  const facts = [car.category, car.seats ? `${car.seats} seats` : null].filter(Boolean).join(' \u00b7 ');
  return (
    <div data-reveal data-reveal-delay={delay}>
      <Link className="dd-vc" to={`/cars/${car._id}`}>
        <span className="dd-stage">
          {car.image
            ? <img className="dd-vphoto" src={car.image} alt="" loading="lazy" decoding="async" />
            : <VehicleSvg kind={vehicleKindFor(car.category)} />}
        </span>
        <span className="dd-vn">
          <span className="dd-h3">{name}</span>
          <span className="dd-price">{money(car.pricePerDay)}<small> a day</small></span>
        </span>
        {facts && <span className="dd-vm">{facts}</span>}
      </Link>
    </div>
  );
}

const Skeleton = () => (
  <div className="dd-vc dd-vc-skel" aria-hidden="true">
    <span className="dd-stage" />
    <span className="dd-skel-line dd-skel-wide" />
    <span className="dd-skel-line" />
  </div>
);

const FeaturedVehicles = ({ vehicles, loading }) => {
  if (!loading && !vehicles?.length) return null;
  const shown = (vehicles || []).slice(0, SHOWN);

  return (
    <section className="dd-sec" aria-labelledby="home-vehicles" aria-busy={loading || undefined}>
      <div className="dd-wrap">
        <div className="dd-sh" data-reveal>
          <h2 id="home-vehicles">Vehicles on the books</h2>
          <p>A few of the vehicles you can book now. Each one is cleaned and checked before it goes out.</p>
        </div>
        <div className="dd-vg">
          {loading
            ? Array.from({ length: SHOWN }, (_, i) => <Skeleton key={i} />)
            : shown.map((car, i) => <Card key={car._id} car={car} delay={i * 80} />)}
        </div>
      </div>
    </section>
  );
};

export default FeaturedVehicles;

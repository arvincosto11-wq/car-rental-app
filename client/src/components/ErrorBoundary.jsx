import { Component } from 'react';
import { useLocation, Link } from 'react-router-dom';

// What a page shows when its code throws.
//
// WITHOUT THIS, A CRASH IS A WHITE SCREEN. React unmounts the whole tree
// when a render throws and puts nothing in its place, so somebody who
// hits one sees a blank page, the address bar still saying where they
// meant to be, and no way to tell a broken page from a slow one. There
// is no way to report that usefully either: "it does not open" is all
// anybody can say, which is exactly how the Analytics report reached me.
//
// A class, because an error boundary has to be. This is the one thing
// hooks still cannot do.
//
// IT DELIBERATELY SHOWS THE ERROR. This is an internal tool as much as a
// shop — the people who hit a crash here are the owner and the staff,
// and the sentence React already has is more use to them, and to
// whoever they forward it to, than "something went wrong". It is the
// error's own message only: no stack, nothing from the booking or the
// customer that happened to be on screen.
class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // The console still gets everything, which is where a developer
    // looks and where a screenshot of devtools comes from.
    console.error('Page crashed:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const s = {
      wrap: {
        minHeight: '70vh', display: 'grid', placeItems: 'center',
        padding: '40px 24px', background: 'var(--rd-app-bg)',
      },
      card: {
        maxWidth: '560px', width: '100%', background: 'var(--rd-surface)',
        border: '1px solid var(--rd-line)', borderRadius: '16px', padding: '28px',
      },
      h1: { margin: '0 0 8px', fontSize: '20px', fontWeight: 800, color: 'var(--rd-ink)' },
      body: { margin: '0 0 18px', fontSize: '14px', color: 'var(--rd-ink-muted)', lineHeight: 1.6 },
      detail: {
        margin: '0 0 20px', padding: '12px 14px', borderRadius: '10px',
        background: 'var(--rd-sunk)', border: '1px solid var(--rd-line)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '12.5px', color: 'var(--rd-ink)', overflowWrap: 'anywhere',
      },
      row: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
      primary: {
        padding: '10px 18px', borderRadius: '10px', border: 'none',
        background: 'var(--rd-accent)', color: 'var(--rd-on-accent)',
        fontSize: '14px', fontWeight: 600, cursor: 'pointer',
      },
      secondary: {
        padding: '10px 18px', borderRadius: '10px',
        border: '1px solid var(--rd-line-strong)', background: 'transparent',
        color: 'var(--rd-ink)', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
      },
    };

    return (
      <div style={s.wrap}>
        <div style={s.card} role="alert">
          <h1 style={s.h1}>This page could not be drawn</h1>
          <p style={s.body}>
            Nothing you did caused it and nothing has been saved or lost. The rest of the
            site still works — the message below is what went wrong, and it is worth
            passing on exactly as written.
          </p>
          <p style={s.detail}>{String(error?.message || error)}</p>
          <div style={s.row}>
            <button type="button" style={s.primary} onClick={() => window.location.reload()}>
              Try again
            </button>
            <Link to="/" style={{ ...s.secondary, display: 'inline-block', textDecoration: 'none' }}>
              Go to the homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }
}

// Keyed on the path so that leaving a broken page clears the error.
//
// An error boundary holds its error until it is remounted. Without the
// key, one crash would follow somebody around the site: every later page
// would render this instead of itself, and the app would look far more
// broken than it is.
const ErrorBoundary = ({ children }) => {
  const location = useLocation();
  return <Boundary key={location.pathname}>{children}</Boundary>;
};

export default ErrorBoundary;

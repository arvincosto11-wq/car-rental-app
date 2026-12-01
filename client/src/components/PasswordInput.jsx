import { useState } from 'react';
import { EyeToggleIcon } from './AnimatedStateIcons';

// Password <input> with a show/hide toggle. Accepts the same props as a
// plain <input type="password"> plus `isDark` for the toggle icon's color.
// isDark is gone from the signature and not from the callers: it used to
// pick the border and text greys, which are tokens now. Anything still
// passing it lands in ...rest, where React drops an unknown prop.
const PasswordInput = ({ id, style, value, onChange, placeholder, required, minLength, ...rest }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ position: 'relative' }}>
      <input
        id={id}
        style={{ ...style, paddingRight: '40px', width: '100%', boxSizing: 'border-box' }}
        type={visible ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        minLength={minLength}
        {...rest}
      />
      <button
        type="button"
        className="icon-toggle-btn"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        style={{
          position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
          background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--rd-ink-muted)',
        }}
      >
        <EyeToggleIcon active={!visible} size={20} color={'var(--rd-ink-muted)'} />
      </button>
    </div>
  );
};

export default PasswordInput;

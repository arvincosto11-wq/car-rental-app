import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { GOLD, GOLD_DARK, ON_GOLD, goldInk} from '../theme';
import PasswordInput from '../components/PasswordInput';
import AuthBrandPanel from '../components/AuthBrandPanel';
import usePageTitle from '../hooks/usePageTitle';
import api from '../api';

const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const Login = () => {
  usePageTitle('Login');
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', form);
      login(res.data.user, res.data.token);
      const role = res.data.user.role;
      navigate(role === 'admin' ? '/admin' : role === 'consignor' ? '/host' : '/my-bookings');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const styles = {
    container: {
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--rd-sunk)',
      padding: '40px 16px',
    },
    card: {
      display: 'flex',
      width: '100%',
      maxWidth: '900px',
      borderRadius: '20px',
      overflow: 'hidden',
      border: `1px solid ${'var(--rd-line)'}`,
      boxShadow: isDark ? '0 20px 60px rgba(0,0,0,0.5)' : '0 20px 60px rgba(0,0,0,0.08)',
    },
    panel: {
      position: 'relative',
      width: '44%',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px',
      background: isDark
        ? 'linear-gradient(160deg, #242526 0%, #18191a 100%)'
        : `linear-gradient(160deg, #e3efe0 0%, #fff 100%)`,
      borderRight: `1px solid ${'var(--rd-line)'}`,
    },
    formSide: {
      flex: 1, minWidth: 0, padding: '48px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'center',
      background: 'var(--rd-surface)',
    },
    title: {
      fontSize: '24px',
      fontWeight: '600',
      color: 'var(--rd-ink)',
      marginBottom: '4px',
    },
    subtitle: {
      fontSize: '14px',
      color: 'var(--rd-ink-muted)',
      marginBottom: '24px',
    },
    error: {
      background: isDark ? 'rgba(220,38,38,0.15)' : '#fef2f2',
      color: isDark ? '#fca5a5' : '#dc2626',
      padding: '10px 14px',
      borderRadius: '8px',
      fontSize: '13px',
      marginBottom: '16px',
    },
    field: { marginBottom: '16px' },
    label: {
      display: 'block',
      fontSize: '13px',
      color: 'var(--rd-ink-muted)',
      marginBottom: '6px',
      fontWeight: '500',
    },
    input: {
      width: '100%',
      padding: '10px 12px',
      border: `1px solid ${'var(--rd-line-strong)'}`,
      borderRadius: '8px',
      fontSize: '14px',
      outline: 'none',
      boxSizing: 'border-box',
      background: 'var(--rd-bg)',
      color: 'var(--rd-ink)',
    },
    btn: {
      width: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
      padding: '11px',
      background: isDark ? GOLD_DARK : GOLD,
      color: ON_GOLD,
      border: 'none',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '500',
      cursor: 'pointer',
      marginTop: '8px',
    },
    footer: {
      textAlign: 'center',
      fontSize: '13px',
      color: 'var(--rd-ink-muted)',
      marginTop: '20px',
    },
    footerLink: {
      color: goldInk(isDark),
      textDecoration: 'none',
      fontWeight: '500',
    },
  };

  return (
    <div style={styles.container}>
      <div className="login-card" style={styles.card}>
        <div className="login-map-panel" style={styles.panel}>
          <AuthBrandPanel tagline="Sign in to manage your bookings and explore our vehicles." />
        </div>

        <div style={styles.formSide}>
          <h1 style={styles.title}>Log In</h1>
          <p style={styles.subtitle}>Enter your details to access your account</p>

          {error && <div style={styles.error}>{error}</div>}

          <form onSubmit={handleSubmit}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="login-email">Email</label>
              <input
                id="login-email"
                style={styles.input}
                type="email"
                placeholder="Enter your email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="login-password">Password</label>
              <PasswordInput
                id="login-password"
                style={styles.input}
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              <p style={{ textAlign: 'right', marginTop: '6px' }}>
                <Link to="/forgot-password" style={{ ...styles.footerLink, fontSize: '12px' }}>Forgot password?</Link>
              </p>
            </div>
            <button style={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Logging in...' : 'Log In'}
              {!loading && <ArrowIcon />}
            </button>
          </form>

          <p style={styles.footer}>
            Don't have an account?{' '}
            <Link to="/register" style={styles.footerLink}>Register</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;

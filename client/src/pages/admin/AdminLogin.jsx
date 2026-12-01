import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api';
import { BRAND, ACCENT_RAW } from '../../brand';

const AdminLogin = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, clearSession } = useAuth();
  const navigate = useNavigate();

  // clearSession, not logout: this runs on mount to throw away a stale
  // session, and nobody asked for it. logout() raises the veil and says
  // "You're signed out", which here would be announcing something the
  // person did not do.
  useEffect(() => {
    clearSession();
  }, [clearSession]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', form);
      if (res.data.user.role !== 'admin') {
        setError('Access denied. Admin accounts only.');
        return;
      }
      login(res.data.user, res.data.token);
      navigate('/admin');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logoWrap}>
          <img src={BRAND.logo} alt="" style={{ width: '36px', height: '36px', borderRadius: '50%' }} />
          <h1 style={styles.logoText}>{BRAND.short}</h1>
        </div>
        <h2 style={styles.title}>Admin Portal</h2>
        <p style={styles.subtitle}>Sign in to access the admin dashboard</p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={styles.field}>
            <label style={styles.label}>Email</label>
            <input
              style={styles.input}
              type="email"
              placeholder="Enter admin email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input
              style={styles.input}
              type="password"
              placeholder="Enter password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={styles.footer}>
          <a href="/" style={styles.footerLink}>← Back to main site</a>
        </div>
      </div>
    </div>
  );
};

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#18191a',
  },
  card: {
    background: '#242526',
    padding: '40px',
    borderRadius: '16px',
    border: '1px solid #3a3b3c',
    width: '100%',
    maxWidth: '400px',
  },
  logoWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    marginBottom: '24px',
  },
  logoIcon: { fontSize: '28px' },
  logoText: {
    fontSize: '22px',
    fontWeight: '700',
    color: '#e4e6eb',
  },
  title: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#e4e6eb',
    textAlign: 'center',
    marginBottom: '4px',
  },
  subtitle: {
    fontSize: '13px',
    color: '#b0b3b8',
    textAlign: 'center',
    marginBottom: '28px',
  },
  error: {
    background: 'rgba(220,38,38,0.15)',
    color: '#fca5a5',
    padding: '10px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    marginBottom: '16px',
    border: '1px solid rgba(220,38,38,0.3)',
  },
  field: { marginBottom: '16px' },
  label: {
    display: 'block',
    fontSize: '13px',
    color: '#b0b3b8',
    marginBottom: '6px',
    fontWeight: '500',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #3a3b3c',
    borderRadius: '8px',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
    background: '#18191a',
    color: '#e4e6eb',
  },
  btn: {
    width: '100%',
    padding: '11px',
    // ACCENT_RAW rather than the token: this page is dark whichever theme
    // the browser is in, so it needs the dark pair spelt out. It is also
    // the only file in the app with no isDark to branch on.
    background: ACCENT_RAW.dark,
    color: ACCENT_RAW.onDark,
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    marginTop: '8px',
  },
  footer: {
    textAlign: 'center',
    marginTop: '24px',
  },
  footerLink: {
    fontSize: '13px',
    color: '#8a8d91',
    textDecoration: 'none',
  },
};

export default AdminLogin;
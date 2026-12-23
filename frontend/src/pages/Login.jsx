import { useState, useEffect } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import Brand from '../components/Brand';
import PasswordInput from '../components/PasswordInput';
import ThemeToggle from '../components/ThemeToggle';
import { Alert, Field, Loading } from '../components/ui';

const SAMPLE = [['Basmati rice 5kg', '1', '11.50'], ['Orange juice 1L', '2', '5.80'], ['Chocolate cookies', '3', '6.00']];

function SampleReceipt() {
  return (
    <div className="login-receipt" aria-hidden="true">
      <div className="login-receipt-head"><b>Corner Mart</b><span>Till 1</span></div>
      {SAMPLE.map(([name, qty, total]) => <div key={name}><span>{qty} × {name}</span><span>{total}</span></div>)}
      <div className="login-receipt-total"><span>Total</span><span>23.30</span></div>
    </div>
  );
}

export default function Login() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/auth/setup-status')
      .then((res) => setNeedsSetup(res.data.needsSetup))
      .catch(() => setNeedsSetup(false))
      .finally(() => setChecking(false));
  }, []);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (needsSetup) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <section className="login-side">
        <Brand />
        <div className="login-pitch">
          <h1>Run the till, the stockroom and the books from one place.</h1>
          <SampleReceipt />
        </div>
      </section>

      <main className="login-main">
        <div className="login-theme"><ThemeToggle /></div>
        <div className="login-box">
          <h2>{needsSetup ? 'Set up your store' : 'Sign in'}</h2>
          <p className="muted">{needsSetup ? 'Create the first admin account to get started.' : 'Use the email your store admin set up for you.'}</p>

          {checking ? (
            <Loading />
          ) : (
            <form onSubmit={submit} className="stack">
              {needsSetup && (
                <Field label="Full name"><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></Field>
              )}
              <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@yourstore.com" required /></Field>
              <div className="field">
                <label className="field-label" htmlFor="password">Password</label>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  minLength={6}
                  required
                />
              </div>
              <Alert>{error}</Alert>
              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
                {busy ? 'Please wait…' : needsSetup ? 'Create admin account' : 'Sign in'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

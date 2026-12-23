import { useEffect, useId, useState } from 'react';
import { KeyRound, LogOut, Mail, Palette, Trash2, UserRound } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Modal from './Modal';
import PasswordInput from './PasswordInput';
import Spinner from './Spinner';
import ThemePicker from './ThemePicker';
import { Alert, Avatar, Badge } from './ui';

const SIGN_OUT_DELAY = 3000;
const MODES = { light: 'Light', dark: 'Dark', system: 'Auto, matches this device' };
const ROLES = { admin: ['Admin', 'violet'], manager: ['Manager', 'info'], cashier: ['Cashier', ''] };

function LabelledInput({ label, hint, password = false, ...props }) {
  const id = useId();
  const Control = password ? PasswordInput : 'input';
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <Control id={id} {...props} />
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

/** One setting: a summary row that opens into its own small form. */
function AccountRow({ icon: Icon, title, value, action, open, onToggle, disabled, danger = false, closeLabel = 'Cancel', children }) {
  const panelId = useId();
  return (
    <li className={`account-row${open ? ' open' : ''}${danger ? ' danger' : ''}`}>
      <div className="account-row-head">
        <span className="account-row-icon"><Icon size={18} strokeWidth={1.8} /></span>
        <div className="account-row-text">
          <h3>{title}</h3>
          <p>{value}</p>
        </div>
        {action && (
          <button type="button" className={`btn btn-sm${danger && !open ? ' btn-danger-quiet' : ''}`} aria-expanded={open} aria-controls={panelId} aria-label={open ? `${closeLabel}: ${title}` : `${action}: ${title}`} onClick={onToggle} disabled={disabled}>
            {open ? closeLabel : action}
          </button>
        )}
      </div>
      <div id={panelId}>{open && children}</div>
    </li>
  );
}

export default function AccountModal({ onClose }) {
  const { user, updateUser, logout } = useAuth();
  const { mode } = useTheme();
  const [section, setSection] = useState('');
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const locked = busy || signingOut;
  const [roleLabel, roleTone] = ROLES[user.role] || [user.role, ''];

  useEffect(() => {
    if (!signingOut) return undefined;
    const t = setTimeout(logout, SIGN_OUT_DELAY);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signingOut]);

  const toggle = (name) => () => {
    setSection(section === name ? '' : name);
    setForm({ name: user.name, email: user.email, currentPassword: '', newPassword: '', confirmPassword: '' });
    setError('');
    setNotice('');
  };

  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }), required: true, disabled: locked });

  const save = (request, message) => async (e) => {
    e.preventDefault();
    setError('');
    if (section === 'password' && form.newPassword !== form.confirmPassword) {
      setError("The new passwords don't match");
      return;
    }
    setBusy(true);
    try {
      const res = await request();
      if (section === 'delete') {
        logout();
        return;
      }
      if (res.data.user) updateUser(res.data.user);
      setSection('');
      setNotice(message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    }
    setBusy(false);
  };

  const submitButton = (label, className = 'btn-primary') => (
    <>
      <Alert>{error}</Alert>
      <button type="submit" className={`btn ${className}`} disabled={locked}>{busy ? <><Spinner size={16} /> Please wait…</> : label}</button>
    </>
  );
  const row = (name) => ({ open: section === name, onToggle: toggle(name), disabled: locked });

  return (
    <Modal title="Account settings" onClose={() => !locked && onClose()} width={560}>
      <div className="account">
        <div className="account-profile">
          <Avatar name={user.name} />
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <Badge tone={roleTone}>{roleLabel}</Badge>
        </div>

        <Alert tone="good">{notice}</Alert>

        <ul className="account-list">
          <AccountRow icon={UserRound} title="Name" value={user.name} action="Edit" {...row('name')}>
            <form className="account-form" onSubmit={save(() => api.patch('/auth/me', { name: form.name }), 'Your name has been updated.')}>
              <LabelledInput label="Full name" autoComplete="name" autoFocus {...bind('name')} />
              {submitButton('Save name')}
            </form>
          </AccountRow>

          <AccountRow icon={Mail} title="Email address" value={user.email} action="Change" {...row('email')}>
            <form className="account-form" onSubmit={save(() => api.patch('/auth/me/email', { email: form.email, currentPassword: form.currentPassword }), 'Your email has been changed. Use it the next time you sign in.')}>
              <LabelledInput label="New email address" type="email" autoComplete="email" autoFocus {...bind('email')} />
              <LabelledInput label="Current password" password autoComplete="current-password" {...bind('currentPassword')} />
              {submitButton('Save email')}
            </form>
          </AccountRow>

          <AccountRow icon={KeyRound} title="Password" value="Use at least 6 characters" action="Reset" {...row('password')}>
            <form className="account-form" onSubmit={save(() => api.patch('/auth/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword }), 'Your password has been changed.')}>
              <LabelledInput label="Current password" password autoComplete="current-password" autoFocus {...bind('currentPassword')} />
              <div className="grid-2">
                <LabelledInput label="New password" password autoComplete="new-password" minLength={6} {...bind('newPassword')} />
                <LabelledInput label="Repeat new password" password autoComplete="new-password" minLength={6} {...bind('confirmPassword')} />
              </div>
              {submitButton('Save password')}
            </form>
          </AccountRow>

          <AccountRow icon={Palette} title="Appearance" value={MODES[mode]} action="Change" closeLabel="Done" {...row('appearance')}>
            <div className="account-form"><ThemePicker /></div>
          </AccountRow>

          <AccountRow
            icon={Trash2}
            title="Delete account"
            value={user.isMainAdmin ? "The main admin account can't be deleted, so the store always has an owner." : 'Permanently remove your access to this store'}
            action={user.isMainAdmin ? '' : 'Delete'}
            danger
            {...row('delete')}
          >
            <form className="account-form" onSubmit={save(() => api.delete('/auth/me', { data: { currentPassword: form.currentPassword } }))}>
              <p className="muted">You'll be signed out right away and won't be able to sign in again. Sales you recorded stay in the store's history. This cannot be undone.</p>
              <LabelledInput label="Enter your password to confirm" password autoComplete="current-password" autoFocus {...bind('currentPassword')} />
              {submitButton('Delete my account', 'btn-danger')}
            </form>
          </AccountRow>
        </ul>

        <div className="modal-actions account-foot">
          <button type="button" className="btn btn-block signout" onClick={() => setSigningOut(true)} disabled={locked} aria-busy={signingOut}>
            {signingOut ? <><Spinner size={18} /> Signing out…</> : <><LogOut size={18} /> Sign out</>}
          </button>
          <span className="sr-only" role="status">{signingOut ? 'Signing out' : ''}</span>
        </div>
      </div>
    </Modal>
  );
}

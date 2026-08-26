import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ILBrandPanel from '../components/ILBrandPanel';
import './LoginPage.css';

const GRADES = ['Class 11', 'Class 12'];
const STREAMS = ['JEE', 'NEET'];
const EXAMS_BY_STREAM = {
  JEE: ['JEE Main', 'JEE Advanced', 'JEE Main & Advanced'],
  NEET: ['NEET UG'],
};
const STUDY_HOUR_OPTIONS = Array.from({ length: 10 }, (_, i) => `${i + 1} hr`);

function IndiaFlag() {
  return (
    <svg width="22" height="15" viewBox="0 0 22 15" aria-hidden="true">
      <rect width="22" height="5" y="0" fill="#FF9933" />
      <rect width="22" height="5" y="5" fill="#fff" />
      <rect width="22" height="5" y="10" fill="#138808" />
      <circle cx="11" cy="7.5" r="2" fill="none" stroke="#000080" strokeWidth="0.7" />
      <circle cx="11" cy="7.5" r="0.5" fill="#000080" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#25D366" />
      <path
        fill="#fff"
        d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.1-.3.2-.6.1-.3-.1-1.2-.4-2.2-1.4-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.1 0 1.2.9 2.4 1 2.5.1.2 1.8 2.8 4.4 3.9 2.6 1.1 2.6.7 3.1.7.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3z"
      />
    </svg>
  );
}

function digitsFromPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
  return digits.slice(0, 10);
}

function FieldSelect({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  disabled = false,
}) {
  const rootRef = useRef(null);
  const listId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div
      className={`il-field-select${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`}
      ref={rootRef}
    >
      <span className="il-field-select-label">{label}</span>
      <button
        type="button"
        className="il-field-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
      >
        <span className={value ? '' : 'is-placeholder'}>{value || placeholder}</span>
        <svg className="il-field-select-chevron" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M2.5 4.25L6 7.75L9.5 4.25"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && !disabled ? (
        <ul className="il-field-select-menu" id={listId} role="listbox">
          {options.map((opt) => (
            <li key={opt} role="option" aria-selected={opt === value}>
              <button
                type="button"
                className={`il-field-select-option${opt === value ? ' is-selected' : ''}`}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
              >
                {opt}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function SignupPage() {
  const { signup, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const verified = Boolean(location.state?.phoneVerified);
  const initialPhone = digitsFromPhone(location.state?.localPhone || location.state?.phone);

  const [mode, setMode] = useState(verified ? 'account' : 'phone');
  const [phone, setPhone] = useState(initialPhone);
  const [agreeTc, setAgreeTc] = useState(true);
  const [whatsapp, setWhatsapp] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState('');
  const [stream, setStream] = useState('');
  const [targetExam, setTargetExam] = useState('');
  const [dailyStudyHours, setDailyStudyHours] = useState('2 hr');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const phoneDigits = useMemo(() => phone.replace(/\D/g, '').slice(0, 10), [phone]);
  const canGetOtp = phoneDigits.length === 10 && agreeTc;
  const examOptions = stream ? EXAMS_BY_STREAM[stream] || [] : [];
  const storedPhone =
    location.state?.phone || (phoneDigits ? `+91${phoneDigits}` : undefined);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  function onStreamChange(next) {
    setStream(next);
    const opts = EXAMS_BY_STREAM[next] || [];
    setTargetExam(opts[0] || '');
  }

  async function handleSignup(e) {
    e.preventDefault();
    setError('');
    if (!stream) {
      setError('Select your stream (JEE or NEET)');
      return;
    }
    if (!targetExam) {
      setError('Select your target exam');
      return;
    }
    const hours = Number(String(dailyStudyHours).replace(/\D/g, ''));
    if (!Number.isFinite(hours) || hours < 1 || hours > 10) {
      setError('Select how many hours you can study daily (1–10)');
      return;
    }
    setLoading(true);
    try {
      await signup({
        name,
        email,
        password,
        phone: storedPhone || (phoneDigits ? `+91${phoneDigits}` : undefined),
        grade,
        stream,
        targetRank: 1000,
        targetExam,
        dailyStudyHours: hours,
      });
      const next = location.state?.from || '/';
      navigate(next, { replace: true });
    } catch (err) {
      const msg = err?.message;
      setError(typeof msg === 'string' ? msg : 'Could not create account');
    } finally {
      setLoading(false);
    }
  }

  function handleGetOtp(e) {
    e.preventDefault();
    if (!canGetOtp) return;
    setError('');
    setMode('account');
  }

  return (
    <div className={`il-login-page${mode === 'account' ? ' is-signup-account' : ''}`}>
      <ILBrandPanel />

      <main className="il-login-panel">
        <div className="il-login-panel-inner">
          {mode === 'phone' ? (
            <>
              <h1 className="il-login-welcome">Welcome</h1>
              <p className="il-login-sub">
                Please enter your phone number or choose an alternative method to log in.
              </p>

              <form className="il-signup-phone-form" onSubmit={handleGetOtp}>
                <div className="il-phone-field">
                  <span className="il-phone-label">Phone number</span>
                  <div className="il-phone-input-box">
                    <button type="button" className="il-phone-country-trigger" tabIndex={-1}>
                      <IndiaFlag />
                      <span className="il-phone-country-code">+91</span>
                    </button>
                    <span className="il-phone-divider" aria-hidden="true" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      className="il-phone-input"
                      placeholder="9876543210"
                      value={phoneDigits}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      aria-label="Phone number"
                    />
                  </div>
                </div>

                <div className="il-phone-consent">
                  <label className="il-phone-consent-row">
                    <input
                      type="checkbox"
                      checked={agreeTc}
                      onChange={(e) => setAgreeTc(e.target.checked)}
                    />
                    <span className={`il-phone-check${agreeTc ? ' is-on' : ''}`} aria-hidden="true" />
                    <span className="il-phone-consent-text">
                      By signing up you agree to our{' '}
                      <a href="#tc" onClick={(e) => e.preventDefault()}>
                        T&amp;C
                      </a>{' '}
                      and{' '}
                      <a href="#privacy" onClick={(e) => e.preventDefault()}>
                        Privacy Policy
                      </a>
                    </span>
                  </label>

                  <label className="il-phone-consent-row">
                    <input
                      type="checkbox"
                      checked={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.checked)}
                    />
                    <span
                      className={`il-phone-check${whatsapp ? ' is-on' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="il-phone-consent-text">
                      Receive updates on WhatsApp
                      <WhatsAppIcon />
                    </span>
                  </label>
                </div>

                {error ? <p className="il-login-error">{error}</p> : null}

                <button
                  type="submit"
                  className={`il-phone-otp-btn${!canGetOtp ? ' is-disabled' : ''}`}
                  disabled={!canGetOtp}
                >
                  Get OTP
                </button>
              </form>

              <p className="il-login-switch">
                <Link to="/login">Login with username</Link>
              </p>
            </>
          ) : (
            <>
              <h1 className="il-login-welcome">Create account</h1>
              <p className="il-login-sub">
                {verified ? 'Phone verified' : 'Complete your profile'}
                {phoneDigits ? ` · +91 ${phoneDigits}` : ''}
              </p>

              <form className="il-login-form il-signup-account-form" onSubmit={handleSignup}>
                <label>
                  Full name
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rahul Sharma"
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                  />
                </label>

                <div className="il-signup-grid">
                  <FieldSelect
                    label="Grade"
                    value={grade}
                    options={GRADES}
                    onChange={setGrade}
                  />
                  <FieldSelect
                    label="Stream"
                    value={stream}
                    options={STREAMS}
                    onChange={onStreamChange}
                  />
                </div>

                <FieldSelect
                  label="Target exam"
                  value={targetExam}
                  options={examOptions}
                  onChange={setTargetExam}
                  disabled={!stream}
                  placeholder={stream ? 'Select exam' : 'Select stream first'}
                />

                <FieldSelect
                  label="Daily self-study hours"
                  value={dailyStudyHours}
                  options={STUDY_HOUR_OPTIONS}
                  onChange={setDailyStudyHours}
                  placeholder="Select hours"
                />

                {error ? <p className="il-login-error">{error}</p> : null}

                <button type="submit" className="il-login-submit" disabled={loading}>
                  {loading ? 'Creating…' : 'Sign up'}
                </button>
              </form>

              <p className="il-login-switch">
                Already have an account? <Link to="/login">Log in</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

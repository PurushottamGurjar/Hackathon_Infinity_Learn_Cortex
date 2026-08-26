import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { verifyOtp } from '../api/auth';
import ILBrandPanel from '../components/ILBrandPanel';
import './LoginPage.css';

const COUNTRIES = [
  { code: 'IN', phone: '91', phoneLength: [10], flagCode: 'in' },
  { code: 'AE', phone: '971', phoneLength: [9], flagCode: 'ae' },
  { code: 'US', phone: '1', phoneLength: [10], flagCode: 'us' },
];

const OTP_LENGTH = 4;
const OTP_RESEND_SECONDS = 45;

function flagUrl(flagCode) {
  return `https://flagcdn.com/w40/${flagCode}.png`;
}

const METHODS = [
  {
    id: 'phone',
    title: 'Phone Number',
    subtitle: 'Log in or Sign up with phone number',
    icon: 'phone',
  },
  {
    id: 'password',
    title: 'Username & Password',
    subtitle: 'For Infinity Learn users',
    icon: 'user',
  },
];

function MethodIcon({ type }) {
  if (type === 'phone') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M8.5 3.75h2.2c.4 0 .75.28.84.67l.9 3.6a.85.85 0 0 1-.24.8l-1.35 1.35a12.4 12.4 0 0 0 4.53 4.53l1.35-1.35a.85.85 0 0 1 .8-.24l3.6.9c.39.1.67.44.67.84v2.2A1.75 1.75 0 0 1 19.8 19.4C11.9 19.4 4.6 12.1 4.6 4.2A1.75 1.75 0 0 1 6.35 2.5h2.15"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5.5 19.2c1.4-3 3.6-4.5 6.5-4.5s5.1 1.5 6.5 4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function isValidPhoneForCountry(phone, country) {
  if (!country || !phone) return false;
  const lengths = country.phoneLength || [];
  if (!lengths.includes(phone.length)) return false;
  if (country.code === 'IN') return /^[6-9]\d{9}$/.test(phone);
  if (country.code === 'AE') return /^[5]\d{8}$/.test(phone);
  return /^\d+$/.test(phone);
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path
        d="M2 3.5L5 6.5L8 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg className="il-phone-wa" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="#25D366"
        d="M8.01 1.3A6.7 6.7 0 0 0 1.35 8c0 1.18.31 2.28.85 3.23L1.3 14.7l3.56-.93A6.67 6.67 0 0 0 8 14.7 6.7 6.7 0 1 0 8.01 1.3Zm3.92 9.56c-.16.46-.95.88-1.33.93-.34.05-.78.07-1.26-.08-.29-.09-.66-.2-1.14-.4-2-.87-3.3-2.9-3.4-3.03-.1-.14-.82-1.09-.82-2.08 0-.99.52-1.48.7-1.68.18-.2.4-.25.53-.25h.38c.12 0 .28-.05.44.34.16.4.55 1.38.6 1.48.05.1.08.22.02.35-.07.14-.1.22-.2.34-.1.12-.21.26-.3.35-.1.1-.2.2-.09.39.12.2.52.86 1.12 1.39.77.68 1.42.9 1.62 1 .2.1.32.08.44-.05.12-.12.5-.58.63-.78.14-.2.27-.16.46-.1.18.07 1.17.55 1.37.65.2.1.33.15.38.23.05.08.05.46-.11.92Z"
      />
    </svg>
  );
}

function SmsBubbleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4 3.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M8 9h8M8 12h5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function formatTimer(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function OtpVerification({
  phoneDisplay,
  fullPhone,
  onVerifiedUser,
  onNeedsSignup,
  onChangePhone,
}) {
  const inputsRef = useRef([]);
  const [digits, setDigits] = useState(() => Array(OTP_LENGTH).fill(''));
  const [activeIndex, setActiveIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(OTP_RESEND_SECONDS);
  const [channel, setChannel] = useState('SMS');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const otp = digits.join('');
  const canVerify = otp.length === OTP_LENGTH && !loading;
  const canResend = secondsLeft <= 0;

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const id = window.setTimeout(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [secondsLeft]);

  function setDigitAt(index, value) {
    setDigits((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }

  function handleChange(index, raw) {
    const cleaned = raw.replace(/\D/g, '');
    setError('');

    if (cleaned.length > 1) {
      // paste / autofill
      const chars = cleaned.slice(0, OTP_LENGTH).split('');
      setDigits((prev) => {
        const next = [...prev];
        chars.forEach((ch, i) => {
          if (index + i < OTP_LENGTH) next[index + i] = ch;
        });
        return next;
      });
      const focusAt = Math.min(index + chars.length, OTP_LENGTH - 1);
      setActiveIndex(focusAt);
      inputsRef.current[focusAt]?.focus();
      return;
    }

    const ch = cleaned.slice(-1);
    setDigitAt(index, ch);
    if (ch && index < OTP_LENGTH - 1) {
      setActiveIndex(index + 1);
      inputsRef.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        setDigitAt(index, '');
        return;
      }
      if (index > 0) {
        setDigitAt(index - 1, '');
        setActiveIndex(index - 1);
        inputsRef.current[index - 1]?.focus();
      }
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
      setActiveIndex(index - 1);
    }
    if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
      setActiveIndex(index + 1);
    }
  }

  function resend(nextChannel) {
    if (!canResend && nextChannel === channel) return;
    setChannel(nextChannel);
    setSecondsLeft(OTP_RESEND_SECONDS);
    setDigits(Array(OTP_LENGTH).fill(''));
    setError('');
    setActiveIndex(0);
    inputsRef.current[0]?.focus();
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (!canVerify) return;
    setError('');
    setLoading(true);
    try {
      const data = await verifyOtp({ phone: fullPhone, otp });
      if (data.exists && data.user) {
        onVerifiedUser(data.user);
        return;
      }
      onNeedsSignup({ phone: fullPhone, localPhone: phoneDisplay });
    } catch (err) {
      const msg = err?.message;
      setError(typeof msg === 'string' ? msg : 'Invalid OTP');
      setDigits(Array(OTP_LENGTH).fill(''));
      setActiveIndex(0);
      inputsRef.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="il-phone-login il-otp-screen">
      <div className="il-phone-header">
        <h1 className="il-login-welcome">OTP Verification</h1>
        <p className="il-login-sub">
          We have sent an OTP via {channel === 'WA' ? 'WhatsApp' : 'SMS'}. You can check your
          Messages app.
        </p>
      </div>

      <form className="il-otp-form" onSubmit={handleVerify}>
        <div className="il-otp-boxes" role="group" aria-label="One-time password">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputsRef.current[i] = el;
              }}
              className={`il-otp-box${activeIndex === i ? ' is-active' : ''}${d ? ' has-value' : ''}`}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              maxLength={OTP_LENGTH}
              value={d}
              aria-label={`Digit ${i + 1}`}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onFocus={() => setActiveIndex(i)}
            />
          ))}
        </div>

        <p className="il-otp-timer">
          {canResend ? (
            <>
              Didn&apos;t get the OTP?{' '}
              <button type="button" className="il-otp-resend" onClick={() => resend(channel)}>
                Request again
              </button>
            </>
          ) : (
            <>
              Didn&apos;t get the OTP? Request again in{' '}
              <span className="il-otp-timer-count">{formatTimer(secondsLeft)}</span>
            </>
          )}
        </p>

        <div className="il-otp-channels">
          <button
            type="button"
            className={`il-otp-channel${channel === 'SMS' ? ' is-selected' : ''}`}
            disabled={!canResend && channel === 'SMS'}
            onClick={() => resend('SMS')}
          >
            <SmsBubbleIcon />
            <span>SMS</span>
          </button>
          <button
            type="button"
            className={`il-otp-channel${channel === 'WA' ? ' is-selected' : ''}`}
            disabled={!canResend && channel === 'WA'}
            onClick={() => resend('WA')}
          >
            <WhatsAppIcon />
            <span>WhatsApp</span>
          </button>
        </div>

        {error ? (
          <p className="il-phone-field-error" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className={`il-phone-otp-btn${!canVerify ? ' is-disabled' : ''}`}
          disabled={!canVerify}
        >
          {loading ? 'Verifying…' : 'Verify'}
        </button>
      </form>

      <div className="il-phone-links">
        <button type="button" className="il-phone-link" onClick={onChangePhone}>
          Change phone number
        </button>
      </div>
    </div>
  );
}

function PhoneLoginForm({ onLoginWithUsername, onSession, onNeedsSignup }) {
  const phoneInputRef = useRef(null);
  const dropdownRef = useRef(null);
  const [phone, setPhone] = useState('');
  const [focused, setFocused] = useState(false);
  const [phoneBlurred, setPhoneBlurred] = useState(false);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [otpError, setOtpError] = useState('');
  const [step, setStep] = useState('phone');
  const [loading, setLoading] = useState(false);
  const [termsChecked, setTermsChecked] = useState(true);
  const [whatsappChecked, setWhatsappChecked] = useState(true);

  const maxLen = useMemo(
    () => Math.max(...(selectedCountry?.phoneLength ?? [10]), 0),
    [selectedCountry],
  );

  const isValidPhone = isValidPhoneForCountry(phone, selectedCountry);
  const canGetOtp = isValidPhone && termsChecked && !loading;
  const fullPhone = `+${selectedCountry.phone}${phone}`;

  const phoneValidationMessage = useMemo(() => {
    if (!selectedCountry || phone.length === 0 || isValidPhone) return null;
    const fullLengthEntered = phone.length === maxLen;
    if (!phoneBlurred && !fullLengthEntered) return null;
    if (selectedCountry.code === 'IN') {
      return 'Please enter a valid 10-digit Indian mobile number';
    }
    if (selectedCountry.code === 'AE') {
      return 'Please enter a valid UAE mobile number';
    }
    return 'Please enter a valid phone number';
  }, [selectedCountry, phone.length, isValidPhone, maxLen, phoneBlurred]);

  const showPhoneInputError = phoneValidationMessage != null;

  useEffect(() => {
    if (step === 'phone') phoneInputRef.current?.focus();
  }, [step]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        countryDropdownOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target)
      ) {
        setCountryDropdownOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setCountryDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [countryDropdownOpen]);

  function handlePhoneChange(e) {
    const numericValue = e.target.value.replace(/\D/g, '').slice(0, maxLen);
    setPhone(numericValue);
    setOtpError('');
  }

  function handleGetOtp() {
    if (!canGetOtp) return;
    setOtpError('');
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setStep('otp');
    }, 350);
  }

  if (step === 'otp') {
    return (
      <OtpVerification
        phoneDisplay={phone}
        fullPhone={fullPhone}
        onVerifiedUser={onSession}
        onNeedsSignup={onNeedsSignup}
        onChangePhone={() => {
          setStep('phone');
          setOtpError('');
        }}
      />
    );
  }

  const fieldClass = [
    'il-phone-field',
    focused ? 'is-focused' : '',
    showPhoneInputError ? 'is-error' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="il-phone-login">
      <div className="il-phone-header">
        <h1 className="il-login-welcome">Welcome</h1>
        <p className="il-login-sub">
          Please enter your phone number or choose an alternative method to log in.
        </p>
      </div>

      <div className={fieldClass}>
        <span className="il-phone-label">Phone number</span>
        <div className="il-phone-input-box">
          <div className="il-phone-dropdown-wrap" ref={dropdownRef}>
            <button
              type="button"
              className="il-phone-country-trigger"
              onClick={() => setCountryDropdownOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={countryDropdownOpen}
              aria-label="Select country code"
            >
              <img
                className="il-phone-flag-img"
                src={flagUrl(selectedCountry.flagCode)}
                alt=""
                width={24}
                height={18}
              />
              <span className="il-phone-country-code">+{selectedCountry.phone}</span>
              <span
                className={`il-phone-chevron${countryDropdownOpen ? ' is-open' : ''}`}
                aria-hidden="true"
              >
                <ChevronIcon />
              </span>
            </button>
            {countryDropdownOpen ? (
              <div className="il-phone-dropdown" role="listbox">
                {COUNTRIES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    role="option"
                    aria-selected={selectedCountry.code === item.code}
                    className={`il-phone-dropdown-item${selectedCountry.code === item.code ? ' is-selected' : ''}`}
                    onClick={() => {
                      if (item.code !== selectedCountry.code) {
                        setPhone('');
                        setOtpError('');
                      }
                      setSelectedCountry(item);
                      setCountryDropdownOpen(false);
                      setPhoneBlurred(false);
                      phoneInputRef.current?.focus();
                    }}
                  >
                    <img
                      className="il-phone-flag-img"
                      src={flagUrl(item.flagCode)}
                      alt=""
                      width={24}
                      height={18}
                    />
                    <span>+{item.phone}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <span className="il-phone-divider" aria-hidden="true" />

          <input
            ref={phoneInputRef}
            value={phone}
            onChange={handlePhoneChange}
            maxLength={maxLen}
            onFocus={() => {
              setFocused(true);
              setCountryDropdownOpen(false);
            }}
            onBlur={() => {
              setFocused(false);
              setPhoneBlurred(true);
            }}
            inputMode="numeric"
            autoComplete="tel-national"
            className="il-phone-input"
            aria-label="Phone number"
          />
        </div>
        {phoneValidationMessage ? (
          <p className="il-phone-field-error" role="alert">
            {phoneValidationMessage}
          </p>
        ) : null}
      </div>

      {otpError ? (
        <p className="il-phone-field-error" role="alert">
          {otpError}
        </p>
      ) : null}

      <div className="il-phone-consent">
        <label className="il-phone-consent-row">
          <input
            type="checkbox"
            checked={termsChecked}
            onChange={(e) => setTermsChecked(e.target.checked)}
          />
          <span className={`il-phone-check${termsChecked ? ' is-on' : ''}`} aria-hidden="true" />
          <span className="il-phone-consent-text">
            By signing up you agree to our{' '}
            <a href="https://infinitylearn.com/terms" target="_blank" rel="noreferrer">
              T&amp;C
            </a>{' '}
            and{' '}
            <a href="https://infinitylearn.com/privacy" target="_blank" rel="noreferrer">
              Privacy Policy
            </a>
          </span>
        </label>
        <label className="il-phone-consent-row">
          <input
            type="checkbox"
            checked={whatsappChecked}
            onChange={(e) => setWhatsappChecked(e.target.checked)}
          />
          <span className={`il-phone-check${whatsappChecked ? ' is-on' : ''}`} aria-hidden="true" />
          <span className="il-phone-consent-text">
            Receive updates on WhatsApp
            <WhatsAppIcon />
          </span>
        </label>
      </div>

      <button
        type="button"
        className={`il-phone-otp-btn${!canGetOtp ? ' is-disabled' : ''}`}
        disabled={!canGetOtp}
        onClick={handleGetOtp}
      >
        {loading ? 'Sending…' : 'Get OTP'}
      </button>

      <div className="il-phone-links">
        <button type="button" className="il-phone-link" onClick={onLoginWithUsername}>
          Login with username
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { login, setSession, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [method, setMethod] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login({ email, password });
      const next = location.state?.from || '/';
      navigate(next, { replace: true });
    } catch (err) {
      const msg = err?.message;
      setError(typeof msg === 'string' ? msg : 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  function handlePhoneSession(user) {
    setSession(user);
    const next = location.state?.from || '/';
    navigate(next, { replace: true });
  }

  function handleNeedsSignup({ phone, localPhone }) {
    navigate('/signup', {
      replace: true,
      state: {
        phone,
        localPhone,
        phoneVerified: true,
        from: location.state?.from,
      },
    });
  }

  return (
    <div className="il-login-page">
      <ILBrandPanel />

      <main className="il-login-panel">
        <div className="il-login-panel-inner">
          {method === null ? (
            <>
              <h1 className="il-login-welcome">Welcome</h1>
              <p className="il-login-sub">Choose a method to Log in or Sign up</p>

              <div className="il-login-methods">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="il-login-method"
                    onClick={() => {
                      setError('');
                      setMethod(m.id);
                    }}
                  >
                    <span className="il-login-method-icon">
                      <MethodIcon type={m.icon} />
                    </span>
                    <span className="il-login-method-copy">
                      <span className="il-login-method-title">{m.title}</span>
                      <span className="il-login-method-sub">{m.subtitle}</span>
                    </span>
                    <span className="il-login-method-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {method === 'password' ? (
            <>
              <h1 className="il-login-welcome">Welcome</h1>
              <p className="il-login-sub">Log in with username &amp; password</p>

              <form className="il-login-form" onSubmit={handleSubmit}>
                <label>
                  Email / Username
                  <input
                    type="email"
                    autoComplete="username"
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
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </label>

                {error ? <p className="il-login-error">{error}</p> : null}

                <button type="submit" className="il-login-submit" disabled={loading}>
                  {loading ? 'Signing in…' : 'Log in'}
                </button>
              </form>

              <p className="il-login-switch">
                New here? <Link to="/signup">Create an account</Link>
              </p>
              <p className="il-login-switch">
                <button type="button" className="il-phone-link" onClick={() => setMethod('phone')}>
                  Login with phone number
                </button>
              </p>
            </>
          ) : null}

          {method === 'phone' ? (
            <PhoneLoginForm
              onLoginWithUsername={() => {
                setError('');
                setMethod('password');
              }}
              onSession={handlePhoneSession}
              onNeedsSignup={handleNeedsSignup}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}

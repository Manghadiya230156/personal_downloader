import React, { useState, useEffect } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import './App.css';

function App() {
  // --- STATE MANAGEMENT ---
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  
  // Auth State
  const [isLogin, setIsLogin] = useState(true);
  const [step, setStep] = useState(1); // 1: Email/Pass, 2: OTP
  const [authForm, setAuthForm] = useState({ email: '', password: '', otp: '' });
  
  // Dashboard State
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [history, setHistory] = useState([]);

  // --- EFFECTS ---
  useEffect(() => {
    if (token) fetchHistory();
  }, [token]);

  // --- API FUNCTIONS ---
  const fetchHistory = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/history/', {
        headers: { 'Authorization': `Token ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // 1. Google Auth Flow
  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const res = await fetch('http://localhost:8000/api/google-login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: credentialResponse.credential })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
      } else { alert("Google Login Failed"); }
    } catch (err) { alert("Server error"); }
  };

  // 2. Manual Login & Signup Flow
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const endpoint = isLogin ? 'login' : 'signup';
    
    try {
      const res = await fetch(`http://localhost:8000/api/${endpoint}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authForm.email, password: authForm.password })
      });
      const data = await res.json();
      
      if (res.ok) {
        if (isLogin) {
          // Login success! Enter Dashboard.
          localStorage.setItem('token', data.token);
          setToken(data.token);
        } else {
          // Signup success! Move to OTP verification step.
          setStep(2); 
        }
      } else {
        alert(data.error);
      }
    } catch (err) { alert("Server error"); }
  };

  // 3. Verify OTP Flow
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:8000/api/verify-signup/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authForm.email, otp: authForm.otp })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
      } else { alert(data.error); }
    } catch (err) { alert("Server error"); }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setStep(1);
    setIsLogin(true);
    setAuthForm({ email: '', password: '', otp: '' });
  };

  const handleDownload = async (format) => {
    if (!url) return setStatus("Please enter a YouTube URL.");
    
    setLoading(true);
    setStatus(`Downloading ${format.toUpperCase()}... This may take a minute.`);

    try {
      const res = await fetch('http://localhost:8000/api/download/', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}` 
        },
        body: JSON.stringify({ url, format }),
      });

      if (!res.ok) throw new Error("Download failed");

      const disposition = res.headers.get('Content-Disposition');
      let filename = `download.${format}`;
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
        if (matches != null && matches[1]) filename = matches[1].replace(/['"]/g, '');
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename; 
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      setStatus("Download complete!");
      setUrl(''); 
      fetchHistory(); 
    } catch (error) {
      setStatus("Failed to download video. Check server logs.");
    } finally {
      setLoading(false);
    }
  };

  // --- RENDER AUTH SCREEN ---
  if (!token) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          
          {step === 1 ? (
            <form onSubmit={handleAuthSubmit} style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
              <h2 style={{textAlign: 'center', margin: '0'}}>{isLogin ? 'Log In' : 'Create Account'}</h2>
              <input 
                type="email" placeholder="Email Address" required 
                value={authForm.email} onChange={e => setAuthForm({...authForm, email: e.target.value})}
              />
              <input 
                type="password" placeholder="Password" required 
                value={authForm.password} onChange={e => setAuthForm({...authForm, password: e.target.value})}
              />
              <button className="primary-btn" type="submit">{isLogin ? 'Log In' : 'Sign Up'}</button>
              
              <p onClick={() => setIsLogin(!isLogin)} className="toggle-text" style={{textAlign: 'center', cursor: 'pointer', color: '#94a3b8', marginTop: '10px'}}>
                {isLogin ? "Need an account? Sign up" : "Already have an account? Log in"}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', margin: '15px 0' }}>
                <hr style={{ flex: 1, borderColor: '#334155' }} />
                <span style={{ padding: '0 10px', color: '#94a3b8', fontSize: '0.9rem' }}>OR</span>
                <hr style={{ flex: 1, borderColor: '#334155' }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <GoogleLogin onSuccess={handleGoogleSuccess} theme="filled_black" text="continue_with" />
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} style={{display: 'flex', flexDirection: 'column', gap: '15px'}}>
              <h2 style={{textAlign: 'center', margin: '0'}}>Verify Email</h2>
              <p className="status-text" style={{ textAlign: 'center' }}>We sent a code to <br/><b>{authForm.email}</b></p>
              <input 
                type="text" placeholder="123456" required 
                value={authForm.otp} onChange={e => setAuthForm({...authForm, otp: e.target.value})}
              />
              <button className="primary-btn" type="submit">Verify & Log In</button>
              <p onClick={() => setStep(1)} className="toggle-text" style={{textAlign: 'center', cursor: 'pointer', color: '#94a3b8', marginTop: '10px'}}>
                Wrong email? Go back.
              </p>
            </form>
          )}

        </div>
      </div>
    );
  }

  // --- RENDER MAIN DASHBOARD ---
  return (
    <div className="dashboard-wrapper">
      <nav className="navbar">
        <h2>Downloader Pro</h2>
        <button className="logout-btn" onClick={handleLogout}>Log Out</button>
      </nav>

      <div className="main-content">
        <div className="download-card">
          <h3>New Download</h3>
          <p className="status-text">{status}</p>
          <input 
            type="text" 
            placeholder="Paste YouTube link here..." 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
          />
          <div className="button-group">
            <button onClick={() => handleDownload('mp4')} disabled={loading} className="btn-mp4">
              {loading ? 'Processing...' : 'Download MP4'}
            </button>
            <button onClick={() => handleDownload('mp3')} disabled={loading} className="btn-mp3">
              {loading ? 'Processing...' : 'Download MP3'}
            </button>
          </div>
        </div>

        <div className="history-section">
          <h3>Your Download History</h3>
          {history.length === 0 ? (
            <p className="no-data" style={{color: '#94a3b8'}}>No downloads yet. Start by pasting a link above!</p>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Format</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item, idx) => (
                    <tr key={idx}>
                      <td className="title-cell" title={item.title}>
                        <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                      </td>
                      <td><span className={`badge ${item.format.toLowerCase()}`}>{item.format}</span></td>
                      <td className="date-cell">{item.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
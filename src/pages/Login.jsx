import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login('Moreira Direções');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Erro ao entrar no sistema');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <video
        className="login-video-bg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      >
        <source src="/mechanic-bg.mp4" type="video/mp4" />
      </video>
      <div className="login-video-overlay" />

      <div className="login-card" style={{ maxWidth: 380, textAlign: 'center' }}>
        <img src="/logo.png" alt="Moreira Direções" className="login-logo" style={{ maxWidth: 220, margin: '0 auto 10px' }} />
        <p className="subtitle" style={{ fontSize: 15, color: 'var(--text-secondary, #8B8BA0)', marginBottom: 24 }}>
          Sistema de Gestão
        </p>

        {error && <div className="login-error" style={{ marginBottom: 16 }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px 20px',
              fontSize: 16,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 4px 16px rgba(245, 166, 35, 0.35)',
              cursor: 'pointer',
            }}
          >
            {loading ? 'Acessando...' : 'Entrar no Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getWhatsappNumber } from '../components/WhatsappLink';

const states = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

function formatCep(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 8);
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return digits;
}

export default function ClientForm() {
  const { id } = useParams();
  const { api } = useAuth();
  const navigate = useNavigate();
  const isEditing = !!id;
  const addressInputRef = useRef(null);

  const [form, setForm] = useState({
    name: '', type: 'pf', cpf_cnpj: '', phone: '', phone2: '',
    email: '', address: '', neighborhood: '', city: 'São Paulo', state: 'SP', zip_code: '', notes: ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cepStatus, setCepStatus] = useState({ loading: false, text: '', isError: false });

  useEffect(() => {
    if (isEditing) {
      const loadClient = async () => {
        try {
          const data = await api(`/clients/${id}?basic=true`);
          setForm({
            name: data.name || '', type: data.type || 'pf', cpf_cnpj: data.cpf_cnpj || data.cpfCnpj || '',
            phone: data.phone || '', phone2: data.phone2 || '', email: data.email || '',
            address: data.address || '', neighborhood: data.neighborhood || '',
            city: data.city || '', state: data.state || 'SP', zip_code: data.zip_code || data.zipCode || '',
            notes: data.notes || ''
          });
        } catch (err) {
          setError(err.message);
        }
      };
      loadClient();
    }
  }, [id]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const lookupCep = async (cepValue) => {
    const digits = String(cepValue || '').replace(/\D/g, '');
    if (digits.length !== 8) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCepStatus({ loading: false, text: 'Sem internet — preencha o endereço manualmente.', isError: false });
      return;
    }

    setCepStatus({ loading: true, text: 'Buscando endereço pelo CEP...', isError: false });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal });
      if (!res.ok) throw new Error('Falha na consulta');
      const data = await res.json();
      if (data.erro) {
        setCepStatus({ loading: false, text: 'CEP não encontrado — preencha manualmente.', isError: true });
        return;
      }

      setForm(prev => ({
        ...prev,
        address: data.logradouro || prev.address,
        neighborhood: data.bairro || prev.neighborhood,
        city: data.localidade || prev.city || 'São Paulo',
        state: data.uf || prev.state || 'SP',
      }));
      setCepStatus({ loading: false, text: '✓ Endereço preenchido automaticamente! Informe o número da casa.', isError: false });
      setTimeout(() => addressInputRef.current?.focus(), 60);
    } catch {
      setCepStatus({ loading: false, text: 'Não foi possível consultar o CEP agora — preencha manualmente.', isError: false });
    } finally {
      clearTimeout(timer);
    }
  };

  const handleCepChange = (e) => {
    const formatted = formatCep(e.target.value);
    setForm(prev => ({ ...prev, zip_code: formatted }));
    setCepStatus({ loading: false, text: '', isError: false });
    if (formatted.replace(/\D/g, '').length === 8) {
      lookupCep(formatted);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.phone && !getWhatsappNumber(form.phone)) {
      setError('O WhatsApp principal deve conter DDD e um número válido (10 a 15 dígitos).');
      return;
    }
    if (form.phone2 && !getWhatsappNumber(form.phone2)) {
      setError('O WhatsApp alternativo deve conter DDD e um número válido (10 a 15 dígitos).');
      return;
    }
    setSaving(true);
    try {
      if (isEditing) {
        await api(`/clients/${id}`, { method: 'PUT', body: JSON.stringify(form) });
        navigate(`/clientes/${id}`);
      } else {
        const result = await api('/clients', { method: 'POST', body: JSON.stringify(form) });
        navigate(`/clientes/${result.id}/vincular-veiculo`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>{isEditing ? 'Editar Cliente' : 'Novo Cliente'}</h2>
      </div>

      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label>Nome *</label>
              <input name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Tipo</label>
              <select name="type" value={form.type} onChange={handleChange}>
                <option value="pf">Pessoa Física</option>
                <option value="pj">Pessoa Jurídica</option>
              </select>
            </div>
            <div className="form-group">
              <label>{form.type === 'pj' ? 'CNPJ' : 'CPF'}</label>
              <input name="cpf_cnpj" value={form.cpf_cnpj} onChange={handleChange} placeholder={form.type === 'pj' ? '00.000.000/0000-00' : '000.000.000-00'} />
            </div>
            <div className="form-group">
              <label>WhatsApp principal</label>
              <input name="phone" type="tel" inputMode="tel" value={form.phone} onChange={handleChange} placeholder="(11) 90000-0000" />
            </div>
            <div className="form-group">
              <label>WhatsApp alternativo</label>
              <input name="phone2" type="tel" inputMode="tel" value={form.phone2} onChange={handleChange} placeholder="(11) 90000-0000" />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} />
            </div>
          </div>

          <h3 style={{ margin: '20px 0 12px', fontSize: 16 }}>Endereço</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>CEP (preenche endereço automático)</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  name="zip_code"
                  inputMode="numeric"
                  value={form.zip_code}
                  onChange={handleCepChange}
                  placeholder="00000-000"
                  maxLength={9}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => lookupCep(form.zip_code)}
                  disabled={cepStatus.loading || form.zip_code.replace(/\D/g, '').length !== 8}
                  title="Buscar endereço pelo CEP"
                >
                  {cepStatus.loading ? '...' : '🔍'}
                </button>
              </div>
              {cepStatus.text && (
                <div style={{ fontSize: 11.5, marginTop: 4, color: cepStatus.isError ? 'var(--danger)' : '#22c55e' }}>
                  {cepStatus.text}
                </div>
              )}
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label>Endereço (Rua, número, complemento)</label>
              <input
                ref={addressInputRef}
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Rua, número, complemento"
              />
            </div>
            <div className="form-group">
              <label>Bairro</label>
              <input name="neighborhood" value={form.neighborhood} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Cidade</label>
              <input name="city" value={form.city} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Estado</label>
              <select name="state" value={form.state} onChange={handleChange}>
                {states.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Observações</label>
            <textarea name="notes" value={form.notes} onChange={handleChange} />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : (isEditing ? 'Salvar Alterações' : 'Cadastrar Cliente')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

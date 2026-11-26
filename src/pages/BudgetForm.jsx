import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import WhatsappLink from '../components/WhatsappLink';
import CatalogItemsEditor from '../components/CatalogItemsEditor';
import BrandLogo from '../components/BrandLogo';

export default function BudgetForm() {
  const { api } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preClientId = searchParams.get('client_id');

  const [clients, setClients] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [plateSearch, setPlateSearch] = useState('');
  const [plateResults, setPlateResults] = useState([]);
  const [clientId, setClientId] = useState(preClientId || '');
  const [vehicleId, setVehicleId] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [items, setItems] = useState([{ description: '', type: 'servico', quantity: 1, unit_price: '' }]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (preClientId) {
      loadVehicles(preClientId);
      api(`/clients/${preClientId}`).then(c => setClientSearch(c.name)).catch(() => {});
    }
  }, []);

  const searchClients = async (term) => {
    if (term.length < 2) {
      setClients([]);
      return;
    }
    const data = await api(`/clients?search=${encodeURIComponent(term)}`);
    setClients(data.clients || []);
  };

  const searchByPlate = async (term) => {
    setPlateSearch(term);
    if (term.trim().length < 2) {
      setPlateResults([]);
      return;
    }
    try {
      const list = await api(`/vehicles?search=${encodeURIComponent(term.trim())}&limit=15`);
      setPlateResults(list || []);
    } catch {
      setPlateResults([]);
    }
  };

  const loadVehicles = async (cId, preselectVehicleId = '') => {
    const vehs = await api(`/vehicles/client/${cId}`);
    setVehicles(vehs);
    if (preselectVehicleId) {
      setVehicleId(preselectVehicleId);
    } else if (vehs.length === 1) {
      setVehicleId(vehs[0].id);
    }
  };

  const selectClient = (c) => {
    setClientId(c.id);
    setClientSearch(c.name);
    setClients([]);
    setVehicleId('');
    loadVehicles(c.id);
  };

  const selectVehicleFromPlate = async (v) => {
    const cId = v.client_id || v.clientId;
    setPlateSearch(`${v.plate ? `${v.plate} — ` : ''}${v.make} ${v.model}`.trim());
    setPlateResults([]);
    if (!cId) return;
    setClientId(cId);
    setClientSearch(v.client_name || v.clientName || '');
    setClients([]);
    try {
      const [clientObj] = await Promise.all([
        !v.client_name && !v.clientName ? api(`/clients/${cId}?basic=true`).catch(() => null) : Promise.resolve(null),
        loadVehicles(cId, v.id),
      ]);
      if (clientObj?.name) setClientSearch(clientObj.name);
    } catch {
      setVehicleId(v.id);
    }
  };

  const subtotal = items.reduce((sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)), 0);
  const total = subtotal - (Number(discount) || 0);

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientId || !vehicleId) {
      setError('Selecione o cliente e o veículo');
      return;
    }
    if (items.some(i => !i.description || !Number(i.unit_price))) {
      setError('Preencha todos os itens (descrição e valor)');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const result = await api('/budgets', {
        method: 'POST',
        body: JSON.stringify({
          client_id: clientId,
          vehicle_id: vehicleId,
          items: items.map(i => ({
            ...i,
            quantity: Number(i.quantity) || 1,
            unit_price: Number(i.unit_price) || 0,
          })),
          discount: Number(discount) || 0,
          notes,
          valid_until: validUntil || null,
        })
      });
      navigate(`/orcamentos/${result.id}?promptWhatsapp=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header"><h2>Novo Orçamento</h2></div>
      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          {/* Busca Rápida por Placa / Modelo */}
          <div
            className="form-group"
            style={{
              position: 'relative',
              background: 'rgba(245, 166, 35, 0.07)',
              border: '1px solid rgba(245, 166, 35, 0.25)',
              borderRadius: 8,
              padding: '12px 14px',
              marginBottom: 18,
            }}
          >
            <label style={{ color: 'var(--primary)', fontWeight: 700, marginBottom: 6, display: 'block' }}>
              🔍 Atalho de Pátio — Buscar pela Placa ou Modelo do Veículo
            </label>
            <input
              value={plateSearch}
              onChange={e => searchByPlate(e.target.value)}
              placeholder="Digite a placa (ex: ABC1234) ou modelo do carro para preencher Cliente e Veículo automaticamente..."
            />
            {plateResults.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--primary)',
                  borderRadius: 8,
                  zIndex: 25,
                  maxHeight: 240,
                  overflowY: 'auto',
                  boxShadow: 'var(--shadow-lg)',
                }}
              >
                {plateResults.map(v => (
                  <div
                    key={v.id}
                    onClick={() => selectVehicleFromPlate(v)}
                    style={{
                      padding: '10px 14px',
                      cursor: 'pointer',
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card-hover)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <BrandLogo make={v.make} size={22} />
                      <div>
                        <strong style={{ color: 'var(--primary)', letterSpacing: '0.04em' }}>
                          {v.plate || 'SEM PLACA'}
                        </strong>
                        <span style={{ marginLeft: 8, fontWeight: 600 }}>
                          {v.make} {v.model} {v.year}
                        </span>
                      </div>
                    </div>
                    <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      Cliente: <strong style={{ color: 'var(--text-primary)' }}>{v.client_name || v.clientName || '-'}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="form-grid">
            <div className="form-group" style={{ position: 'relative' }}>
              <label>Cliente *</label>
              <input
                value={clientSearch}
                onChange={e => { setClientSearch(e.target.value); searchClients(e.target.value); }}
                placeholder="Digite o nome do cliente..."
              />
              {clients.length > 0 && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)',
                  border: '1px solid var(--border)', borderRadius: 8, zIndex: 10, maxHeight: 200, overflowY: 'auto', boxShadow: 'var(--shadow-lg)'
                }}>
                  {clients.map(c => (
                    <div key={c.id} onClick={() => selectClient(c)} style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card-hover)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <strong>{c.name}</strong>
                      {c.phone && <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}><WhatsappLink phone={c.phone} /></span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="form-group">
              <label>Veículo *</label>
              <select value={vehicleId} onChange={e => setVehicleId(e.target.value)} required>
                <option value="">Selecione o veículo</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.make} {v.model} {v.year} {v.plate && `- ${v.plate}`} ({v.steering_type})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Validade</label>
              <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} />
            </div>
          </div>

          <CatalogItemsEditor items={items} setItems={setItems} title="Itens do Orçamento" />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 20, marginTop: 16 }}>
            <div><span style={{ color: '#64748b' }}>Subtotal: </span><strong>{formatCurrency(subtotal)}</strong></div>
            <div>
              <span style={{ color: '#64748b' }}>Desconto: R$ </span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                value={discount === 0 || discount === '' ? '' : discount}
                onChange={e => {
                  const raw = e.target.value.replace(/^0+(?=\d)/, '');
                  setDiscount(raw === '' ? '' : Number(raw));
                }}
                style={{ width: 100 }}
              />
            </div>
            <div><span style={{ color: '#64748b' }}>Total: </span><strong style={{ fontSize: 18, color: 'var(--primary)' }}>{formatCurrency(total)}</strong></div>
          </div>

          <div className="form-group" style={{ marginTop: 16 }}>
            <label>Observações</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observações sobre o orçamento..." />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando...' : 'Criar Orçamento'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

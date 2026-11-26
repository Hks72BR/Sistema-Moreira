import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import WhatsappLink from '../components/WhatsappLink';
import CatalogItemsEditor from '../components/CatalogItemsEditor';
import BrandLogo from '../components/BrandLogo';

export default function ServiceOrderForm() {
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
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('normal');
  const [kmEntry, setKmEntry] = useState('');
  const [estimatedCompletion, setEstimatedCompletion] = useState('');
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

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const total = items.reduce((sum, i) => sum + ((Number(i.quantity) || 0) * (Number(i.unit_price) || 0)), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientId || !vehicleId) { setError('Selecione o cliente e o veículo'); return; }
    setSaving(true);
    setError('');
    try {
      const validItems = items
        .filter(i => i.description && Number(i.unit_price) > 0)
        .map(i => ({ ...i, quantity: Number(i.quantity) || 1, unit_price: Number(i.unit_price) || 0 }));
      const result = await api('/service-orders', {
        method: 'POST',
        body: JSON.stringify({
          client_id: clientId,
          vehicle_id: vehicleId,
          diagnosis, notes, priority, km_entry: kmEntry, estimated_completion: estimatedCompletion || null,
          items: validItems.length > 0 ? validItems : undefined
        })
      });
      navigate(`/ordens/${result.id}?promptWhatsapp=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header"><h2>Nova Ordem de Serviço</h2></div>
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
              <input value={clientSearch} onChange={e => { setClientSearch(e.target.value); searchClients(e.target.value); }} placeholder="Digite o nome do cliente..." />
              {clients.length > 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, zIndex: 10, maxHeight: 200, overflowY: 'auto', boxShadow: 'var(--shadow-lg)' }}>
                  {clients.map(c => (
                    <div key={c.id} onClick={() => selectClient(c)} style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card-hover)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      <strong>{c.name}</strong>{c.phone && <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}><WhatsappLink phone={c.phone} /></span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="form-group">
              <label>Veículo *</label>
              <select value={vehicleId} onChange={e => setVehicleId(e.target.value)} required>
                <option value="">Selecione</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.make} {v.model} {v.year} {v.plate && `- ${v.plate}`} ({v.steering_type})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Prioridade</label>
              <select value={priority} onChange={e => setPriority(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
            <div className="form-group">
              <label>KM de Entrada</label>
              <input value={kmEntry} onChange={e => setKmEntry(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Previsão de Conclusão</label>
              <input type="date" value={estimatedCompletion} onChange={e => setEstimatedCompletion(e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label>Diagnóstico Inicial</label>
            <textarea value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="Descreva o problema relatado pelo cliente e o diagnóstico inicial..." />
          </div>

          <CatalogItemsEditor items={items} setItems={setItems} title="Serviços e Peças" />
          <div style={{ textAlign: 'right', margin: '12px 0' }}><strong>Total: {formatCurrency(total)}</strong></div>

          <div className="form-group">
            <label>Observações</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando...' : 'Criar OS'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

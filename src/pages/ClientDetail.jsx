import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import WhatsappLink from '../components/WhatsappLink';
import { BrandSelect, ModelSelect } from '../components/VehicleMakeModelPicker';
import BrandLogo from '../components/BrandLogo';
import { getWarrantyStatus } from '../lib/warranty';

const steeringLabels = { hidraulica: 'Hidráulica', eletrica: 'Elétrica', eletrohidraulica: 'Eletro-hidráulica', mecanica: 'Mecânica' };
const statusLabels = {
  aberta: 'Aberta', em_andamento: 'Em Andamento', aguardando_peca: 'Aguard. Peça',
  concluida: 'Concluída', entregue: 'Entregue', cancelada: 'Cancelada',
  pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado'
};

export default function ClientDetail() {
  const { id } = useParams();
  const { api, dataVersion } = useAuth();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState(null);
  const [vehicleForm, setVehicleForm] = useState({
    plate: '', make: '', model: '', year: '', color: '', steering_type: 'hidraulica', chassis: '', km: '', notes: ''
  });
  const [error, setError] = useState('');

  const loadClient = () => {
    api(`/clients/${id}`).then(data => { setClient(data); setLoading(false); }).catch(err => { setError(err.message); setLoading(false); });
  };

  useEffect(() => { loadClient(); }, [id, dataVersion]);

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    try {
      if (editingVehicleId) {
        await api(`/vehicles/${editingVehicleId}`, {
          method: 'PUT',
          body: JSON.stringify({ ...vehicleForm, client_id: id })
        });
      } else {
        await api('/vehicles', {
          method: 'POST',
          body: JSON.stringify({ ...vehicleForm, client_id: id })
        });
      }
      setShowVehicleForm(false);
      setEditingVehicleId(null);
      setVehicleForm({ plate: '', make: '', model: '', year: '', color: '', steering_type: 'hidraulica', chassis: '', km: '', notes: '' });
      loadClient();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartAddVehicle = () => {
    setEditingVehicleId(null);
    setVehicleForm({ plate: '', make: '', model: '', year: '', color: '', steering_type: 'hidraulica', chassis: '', km: '', notes: '' });
    setShowVehicleForm(prev => !prev);
  };

  const handleStartEditVehicle = (v) => {
    setEditingVehicleId(v.id);
    setVehicleForm({
      plate: v.plate || '',
      make: v.make || '',
      model: v.model || '',
      year: v.year || '',
      color: v.color || '',
      steering_type: v.steering_type || 'hidraulica',
      chassis: v.chassis || '',
      km: v.km || '',
      notes: v.notes || ''
    });
    setShowVehicleForm(true);
  };

  const handleDeleteVehicle = async (vehicleId) => {
    if (!confirm('Excluir este veículo?')) return;
    try {
      await api(`/vehicles/${vehicleId}`, { method: 'DELETE' });
      loadClient();
    } catch (err) {
      alert(err.message);
    }
  };

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  if (loading) return <div className="loading">Carregando...</div>;
  if (!client) return <div className="loading">Cliente não encontrado</div>;

  return (
    <div>
      <div className="page-header">
        <h2>{client.name}</h2>
        <div className="actions">
          <Link to={`/clientes/${id}/editar`} className="btn btn-outline">Editar</Link>
          <Link to={`/orcamentos/novo?client_id=${id}`} className="btn btn-primary">+ Orçamento</Link>
          <Link to={`/ordens/nova?client_id=${id}`} className="btn btn-success">+ Nova OS</Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="detail-grid">
        <div>
          {/* Client Info */}
          <div className="card">
            <div className="card-header"><h3>Dados do Cliente</h3></div>
            <div className="detail-info">
              <div className="info-row"><span className="info-label">Tipo:</span><span className="info-value">{client.type === 'pj' ? 'Pessoa Jurídica' : 'Pessoa Física'}</span></div>
              <div className="info-row"><span className="info-label">{client.type === 'pj' ? 'CNPJ' : 'CPF'}:</span><span className="info-value">{client.cpf_cnpj || '-'}</span></div>
              <div className="info-row"><span className="info-label">WhatsApp:</span><span className="info-value"><WhatsappLink phone={client.phone} /></span></div>
              {client.phone2 && <div className="info-row"><span className="info-label">WhatsApp alternativo:</span><span className="info-value"><WhatsappLink phone={client.phone2} /></span></div>}
              <div className="info-row"><span className="info-label">Email:</span><span className="info-value">{client.email || '-'}</span></div>
              <div className="info-row"><span className="info-label">Endereço:</span><span className="info-value">{[client.address, client.neighborhood, client.city, client.state].filter(Boolean).join(', ') || '-'}</span></div>
              {client.notes && <div className="info-row"><span className="info-label">Observações:</span><span className="info-value">{client.notes}</span></div>}
            </div>
          </div>

          {/* Vehicles */}
          <div className="card">
            <div className="card-header">
              <h3>Veículos ({client.vehicles?.length || 0})</h3>
              <button className="btn btn-primary btn-sm" onClick={handleStartAddVehicle}>
                {showVehicleForm ? 'Cancelar' : '+ Adicionar Veículo'}
              </button>
            </div>

            {showVehicleForm && (
              <form
                onSubmit={handleSaveVehicle}
                style={{
                  marginBottom: 16,
                  padding: 16,
                  background: 'var(--bg-surface, #16161F)',
                  border: '1px solid var(--border, #2A2A3A)',
                  borderRadius: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <h4 style={{ margin: 0, fontSize: 14, color: 'var(--gold, #F5A623)' }}>
                    {editingVehicleId ? '✏️ Editar Veículo' : '🚗 Novo Veículo'}
                  </h4>
                  {editingVehicleId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setShowVehicleForm(false);
                        setEditingVehicleId(null);
                      }}
                      style={{ padding: '2px 8px', fontSize: 11 }}
                    >
                      Cancelar Edição
                    </button>
                  )}
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label>Placa</label>
                    <input
                      value={vehicleForm.plate}
                      onChange={e => setVehicleForm({ ...vehicleForm, plate: e.target.value.toUpperCase() })}
                      placeholder="Ex: ABC1D23"
                    />
                  </div>

                  {/* Seletor Avançado de Marca com Mini-Logos */}
                  <BrandSelect
                    value={vehicleForm.make}
                    onChange={val => setVehicleForm(prev => ({ ...prev, make: val }))}
                    required
                  />

                  {/* Seletor Avançado de Modelo com todos os modelos da Marca */}
                  <ModelSelect
                    brand={vehicleForm.make}
                    value={vehicleForm.model}
                    onChange={val => setVehicleForm(prev => ({ ...prev, model: val }))}
                    onSelectBrand={brandName => setVehicleForm(prev => ({ ...prev, make: brandName }))}
                    required
                  />

                  <div className="form-group">
                    <label>Ano</label>
                    <input
                      value={vehicleForm.year}
                      onChange={e => setVehicleForm({ ...vehicleForm, year: e.target.value })}
                      placeholder="Ex: 2023"
                    />
                  </div>
                  <div className="form-group">
                    <label>Cor</label>
                    <input
                      value={vehicleForm.color}
                      onChange={e => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                      placeholder="Ex: Branco, Preto..."
                    />
                  </div>
                  <div className="form-group">
                    <label>Tipo de Direção</label>
                    <select
                      value={vehicleForm.steering_type}
                      onChange={e => setVehicleForm({ ...vehicleForm, steering_type: e.target.value })}
                    >
                      <option value="hidraulica">Hidráulica</option>
                      <option value="eletrica">Elétrica</option>
                      <option value="eletrohidraulica">Eletro-hidráulica</option>
                      <option value="mecanica">Mecânica</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Chassis</label>
                    <input
                      value={vehicleForm.chassis}
                      onChange={e => setVehicleForm({ ...vehicleForm, chassis: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>KM</label>
                    <input
                      value={vehicleForm.km}
                      onChange={e => setVehicleForm({ ...vehicleForm, km: e.target.value })}
                      type="number"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    {editingVehicleId ? 'Atualizar Veículo' : 'Salvar Veículo'}
                  </button>
                  {editingVehicleId && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setShowVehicleForm(false);
                        setEditingVehicleId(null);
                      }}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>
            )}

            {client.vehicles?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhum veículo cadastrado</p>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Placa</th>
                      <th>Veículo</th>
                      <th>Ano</th>
                      <th>Direção</th>
                      <th>KM</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {client.vehicles?.map(v => (
                      <tr key={v.id}>
                        <td><strong>{v.plate || '-'}</strong></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <BrandLogo make={v.make} size={22} />
                            <span>
                              <strong style={{ color: 'var(--text)' }}>{v.make}</strong> {v.model} {v.color && `(${v.color})`}
                            </span>
                          </div>
                        </td>
                        <td>{v.year || '-'}</td>
                        <td><span className="badge badge-aberta">{steeringLabels[v.steering_type] || v.steering_type}</span></td>
                        <td>{v.km || '-'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleStartEditVehicle(v)}
                              style={{ padding: '4px 8px', fontSize: 12 }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteVehicle(v.id)}
                              style={{ padding: '4px 8px', fontSize: 12 }}
                            >
                              Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - History */}
        <div>
          <div className="card">
            <div className="card-header"><h3>Histórico de OS</h3></div>
            {client.serviceOrders?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhuma OS</p>
            ) : (
              client.serviceOrders?.map(so => {
                const warranty = getWarrantyStatus(so);
                return (
                  <div key={so.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                    <Link to={`/ordens/${so.id}`} style={{ fontWeight: 500 }}>{so.code}</Link>
                    <div style={{ fontSize: 13, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <BrandLogo make={so.make} size={16} />
                      <span>{so.make} {so.model} {so.plate && `- ${so.plate}`}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                      <span className={`badge badge-${so.status}`}>{statusLabels[so.status]}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{new Date(so.created_at).toLocaleDateString('pt-BR')}</span>
                    </div>
                    {warranty && warranty.state !== 'pending' && (
                      <div
                        style={{
                          marginTop: 5,
                          fontSize: 11,
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: 5,
                          display: 'inline-block',
                          background: warranty.badgeBg,
                          color: warranty.badgeColor,
                          border: `1px solid ${warranty.badgeBorder}`,
                        }}
                      >
                        {warranty.shortLabel}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="card">
            <div className="card-header"><h3>Orçamentos</h3></div>
            {client.budgets?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhum orçamento</p>
            ) : (
              client.budgets?.map(b => (
                <div key={b.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <Link to={`/orcamentos/${b.id}`} style={{ fontWeight: 500 }}>{b.code}</Link>
                  <div style={{ fontSize: 13, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <BrandLogo make={b.make} size={16} />
                    <span>{b.make} {b.model}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <span className={`badge badge-${b.status}`}>{statusLabels[b.status]}</span>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{formatCurrency(b.total)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

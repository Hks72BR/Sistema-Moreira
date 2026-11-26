import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Icon from '../components/Icon';
import WhatsappLink from '../components/WhatsappLink';
import WhatsappReceiptModal from '../components/WhatsappReceiptModal';
import { printBudget, downloadBudgetPDF } from '../lib/printer';
import { formatPaymentLabel } from '../lib/firestore';
import CatalogItemsEditor from '../components/CatalogItemsEditor';

const statusLabels = { pendente: 'Pendente', aprovado: 'Aprovado', recusado: 'Recusado', expirado: 'Expirado' };
const steeringLabels = { hidraulica: 'Hidráulica', eletrica: 'Elétrica', eletrohidraulica: 'Eletro-hidráulica', mecanica: 'Mecânica' };

const PAYMENT_OPTIONS = [
  { key: 'pix', label: 'PIX', icon: '⚡', desc: 'Transferência instantânea' },
  { key: 'debito', label: 'Cartão de Débito', icon: '💳', desc: 'Pagamento à vista no débito' },
  { key: 'credito', label: 'Cartão de Crédito', icon: '💳', desc: 'À vista (1x) ou parcelado (até 12x)' },
  { key: 'dinheiro', label: 'Dinheiro', icon: '💵', desc: 'Pagamento em espécie' },
];

export default function BudgetDetail() {
  const { id } = useParams();
  const { api, dataVersion } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [budget, setBudget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState({});
  const [creatingOS, setCreatingOS] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editItems, setEditItems] = useState([]);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editValidUntil, setEditValidUntil] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [showWhatsappModal, setShowWhatsappModal] = useState(false);
  const [whatsappModalTitle, setWhatsappModalTitle] = useState('');

  // Modal de Aprovação e Seleção de Forma de Pagamento
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approving, setApproving] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('pix');
  const [creditInstallments, setCreditInstallments] = useState(1);

  const loadBudget = (openPromptAfterLoad = false, promptTitle = '') => {
    api(`/budgets/${id}`).then(async (data) => {
      const cId = data?.client_id || data?.clientId;
      if (data && cId && (!data.client_address || !data.client_neighborhood || !data.client_city)) {
        try {
          const client = await api(`/clients/${cId}?basic=true`);
          if (client) {
            data.client_address = (data.client_address && data.client_address.trim()) || client.address || client.rua || '';
            data.client_neighborhood = (data.client_neighborhood && data.client_neighborhood.trim()) || client.neighborhood || client.bairro || '';
            data.client_city = (data.client_city && data.client_city.trim()) || client.city || client.cidade || '';
            data.client_state = (data.client_state && data.client_state.trim()) || client.state || client.estado || client.uf || '';
            data.client_zip_code = (data.client_zip_code && data.client_zip_code.trim()) || client.zipCode || client.zip_code || client.cep || '';
            data.client_phone = (data.client_phone && data.client_phone.trim()) || client.phone || client.phone2 || client.telefone || '';
            data.client_cpf_cnpj = (data.client_cpf_cnpj && data.client_cpf_cnpj.trim()) || client.cpfCnpj || client.cpf || '';
          }
        } catch (e) {
          // ignore
        }
      }
      setBudget(data);
      setLoading(false);
      if (openPromptAfterLoad && data) {
        setWhatsappModalTitle(promptTitle || `Orçamento ${data.code} Finalizado!`);
        setShowWhatsappModal(true);
      }
    }).catch(() => setLoading(false));
  };

  useEffect(() => {
    const shouldPrompt = searchParams.get('promptWhatsapp') === '1';
    if (shouldPrompt) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('promptWhatsapp');
      setSearchParams(nextParams, { replace: true });
    }
    loadBudget(shouldPrompt);
    api('/settings').then(data => setCompany(data)).catch(() => {});
  }, [id, dataVersion]);

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  const generatePDF = () => {
    downloadBudgetPDF(budget, company);
  };

  const openApprovalPaymentModal = () => {
    setPaymentMethod(budget?.payment_method || 'pix');
    setCreditInstallments(Number(budget?.payment_installments) || 1);
    setShowApproveModal(true);
  };

  const confirmApproveWithPayment = async (e) => {
    if (e) e.preventDefault();
    if (approving) return;
    setApproving(true);
    try {
      const installments = paymentMethod === 'credito' ? Math.max(1, Number(creditInstallments) || 1) : 1;
      const paymentLabel = formatPaymentLabel(paymentMethod, installments);
      await api(`/budgets/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'aprovado',
          payment_method: paymentMethod,
          payment_installments: installments,
          payment_label: paymentLabel,
        }),
      });
      const updated = {
        ...budget,
        status: 'aprovado',
        payment_method: paymentMethod,
        payment_installments: installments,
        payment_label: paymentLabel,
      };
      setBudget(updated);
      setShowApproveModal(false);
      setWhatsappModalTitle(`Orçamento ${budget.code} Aprovado e Pago (${paymentLabel})!`);
      setShowWhatsappModal(true);
    } catch (err) {
      alert(err.message);
    } finally {
      setApproving(false);
    }
  };

  const updateStatus = async (status) => {
    if (status === 'aprovado') {
      openApprovalPaymentModal();
      return;
    }
    if (!confirm(`Deseja ${status === 'recusado' ? 'recusar' : 'alterar'} este orçamento?`)) return;
    try {
      await api(`/budgets/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
      setBudget({ ...budget, status });
    } catch (err) {
      alert(err.message);
    }
  };

  const createOS = async () => {
    if (creatingOS) return;
    setCreatingOS(true);
    try {
      const result = await api('/service-orders', {
        method: 'POST',
        body: JSON.stringify({
          client_id: budget.client_id,
          vehicle_id: budget.vehicle_id,
          budget_id: budget.id,
          payment_method: budget.payment_method || '',
          payment_installments: budget.payment_installments || 1,
          payment_label: budget.payment_label || '',
        })
      });
      navigate(`/ordens/${result.id}?promptWhatsapp=1`);
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingOS(false);
    }
  };

  const openEditBudget = () => {
    setEditItems(
      budget.items?.length
        ? budget.items.map(i => ({
            description: i.description || '',
            type: i.type || 'servico',
            quantity: Number(i.quantity) || 1,
            unit_price: Number(i.unit_price) || 0,
          }))
        : [{ description: '', type: 'servico', quantity: 1, unit_price: 0 }]
    );
    setEditDiscount(Number(budget.discount) || 0);
    setEditValidUntil(budget.valid_until ? String(budget.valid_until).slice(0, 10) : '');
    setEditNotes(budget.notes || '');
    setShowEditModal(true);
  };

  const saveEditBudget = async () => {
    if (savingEdit) return;
    const validItems = editItems.filter(i => i.description && Number(i.unit_price) > 0);
    if (validItems.length === 0) {
      alert('Adicione pelo menos um item com descrição e valor.');
      return;
    }
    setSavingEdit(true);
    try {
      await api(`/budgets/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          items: validItems,
          discount: editDiscount,
          valid_until: editValidUntil || '',
          notes: editNotes,
        }),
      });
      setShowEditModal(false);
      loadBudget(true, `Orçamento ${budget.code} Atualizado!`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Deseja realmente excluir o orçamento ${budget?.code || ''}? Esta ação não pode ser desfeita.`)) return;
    try {
      await api(`/budgets/${id}`, { method: 'DELETE' });
      setShowEditModal(false);
      navigate('/orcamentos');
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="loading">Carregando...</div>;
  if (!budget) return <div className="loading">Orçamento não encontrado</div>;

  const currentPaymentDisplay =
    budget.payment_label ||
    (budget.payment_method ? formatPaymentLabel(budget.payment_method, budget.payment_installments) : '');

  return (
    <div>
      <div className="page-header">
        <h2>Orçamento {budget.code}</h2>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              setWhatsappModalTitle(`Enviar Orçamento ${budget.code}`);
              setShowWhatsappModal(true);
            }}
            style={{ background: '#25D366', borderColor: '#25D366', color: '#081c10', fontWeight: 700 }}
          >
            📲 Enviar WhatsApp
          </button>
          <button className="btn btn-primary" onClick={() => printBudget(budget, company)}><Icon name="printer" /> Imprimir</button>
          <button className="btn btn-outline" onClick={generatePDF}><Icon name="file" /> Baixar PDF</button>
          {budget.status === 'pendente' && (
            <>
              <button className="btn btn-success" onClick={() => updateStatus('aprovado')}><Icon name="check" /> Aprovar & Pagamento</button>
              <button className="btn btn-danger" onClick={() => updateStatus('recusado')}><Icon name="close" /> Recusar</button>
            </>
          )}
          {budget.status === 'aprovado' && (
            <>
              <button className="btn btn-outline" onClick={openApprovalPaymentModal}>
                💳 {currentPaymentDisplay ? 'Alterar Pagamento' : 'Informar Pagamento'}
              </button>
              <button className="btn btn-primary" onClick={createOS} disabled={creatingOS}>
                {creatingOS ? 'Gerando OS...' : <><Icon name="wrench" /> Gerar OS</>}
              </button>
            </>
          )}
          <button className="btn btn-outline" onClick={openEditBudget}><Icon name="edit" /> Editar</button>
          <button className="btn btn-danger btn-sm" onClick={handleDelete}>Excluir</button>
        </div>
      </div>

      <div className="detail-grid">
        <div>
          <div className="card">
            <div className="card-header">
              <h3>Detalhes</h3>
              <span className={`badge badge-${budget.status}`}>{statusLabels[budget.status]}</span>
            </div>
            <div className="detail-info">
              <div className="info-row"><span className="info-label">Cliente:</span><span className="info-value"><Link to={`/clientes/${budget.client_id}`}>{budget.client_name}</Link></span></div>
              <div className="info-row"><span className="info-label">WhatsApp:</span><span className="info-value"><WhatsappLink phone={budget.client_phone} /></span></div>
              {budget.client_address && (
                <div className="info-row">
                  <span className="info-label">Endereço:</span>
                  <span className="info-value">
                    {[budget.client_address, budget.client_neighborhood, [budget.client_city, budget.client_state].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}
                  </span>
                </div>
              )}
              <div className="info-row"><span className="info-label">Veículo:</span><span className="info-value">{budget.make} {budget.model} {budget.year} {budget.color && `(${budget.color})`}</span></div>
              <div className="info-row"><span className="info-label">Placa:</span><span className="info-value">{budget.plate || '-'}</span></div>
              <div className="info-row"><span className="info-label">Direção:</span><span className="info-value">{steeringLabels[budget.steering_type] || budget.steering_type}</span></div>
              <div className="info-row">
                <span className="info-label">Forma de Pagamento:</span>
                <span className="info-value" style={{ fontWeight: 700, color: currentPaymentDisplay ? 'var(--success)' : 'var(--text-muted)' }}>
                  {currentPaymentDisplay || 'Aguardando aprovação / pagamento'}
                </span>
              </div>
              <div className="info-row"><span className="info-label">Criado por:</span><span className="info-value">{budget.created_by_name}</span></div>
              <div className="info-row"><span className="info-label">Data:</span><span className="info-value">{new Date(budget.created_at).toLocaleString('pt-BR')}</span></div>
              <div className="info-row"><span className="info-label">Garantia:</span><span className="info-value" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 15 }}>🛡️ 6 MESES DE GARANTIA em serviços e peças</span></div>
              {budget.valid_until && <div className="info-row"><span className="info-label">Validade:</span><span className="info-value">{new Date(budget.valid_until).toLocaleDateString('pt-BR')}</span></div>}
              {budget.notes && <div className="info-row"><span className="info-label">Obs:</span><span className="info-value">{budget.notes}</span></div>}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Itens</h3></div>
            <table>
              <thead>
                <tr><th>Descrição</th><th>Tipo</th><th>Qtd</th><th>Vlr Unit.</th><th>Total</th></tr>
              </thead>
              <tbody>
                {budget.items?.map(item => (
                  <tr key={item.id}>
                    <td>{item.description}</td>
                    <td>{item.type === 'peca' ? 'Peça' : 'Serviço'}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.unit_price)}</td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(item.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan="4" style={{ textAlign: 'right', fontWeight: 500 }}>Subtotal:</td><td style={{ fontWeight: 600 }}>{formatCurrency(budget.subtotal)}</td></tr>
                {budget.discount > 0 && <tr><td colSpan="4" style={{ textAlign: 'right', fontWeight: 500 }}>Desconto:</td><td style={{ color: 'var(--danger)' }}>-{formatCurrency(budget.discount)}</td></tr>}
                <tr><td colSpan="4" style={{ textAlign: 'right', fontWeight: 700, fontSize: 16 }}>Total:</td><td style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)' }}>{formatCurrency(budget.total)}</td></tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Ações Rápidas</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setWhatsappModalTitle(`Enviar Orçamento ${budget.code}`);
                  setShowWhatsappModal(true);
                }}
                style={{ justifyContent: 'center', background: '#25D366', borderColor: '#25D366', color: '#081c10', fontWeight: 700 }}
              >
                📲 Enviar Comprovante no WhatsApp
              </button>
              <button className="btn btn-primary" onClick={() => printBudget(budget, company)} style={{ justifyContent: 'center' }}><Icon name="printer" /> Imprimir na Impressora</button>
              <button className="btn btn-outline" onClick={generatePDF} style={{ justifyContent: 'center' }}><Icon name="file" /> Baixar PDF</button>
              <button className="btn btn-outline" onClick={openEditBudget} style={{ justifyContent: 'center' }}><Icon name="edit" /> Editar Orçamento</button>
              <Link to={`/clientes/${budget.client_id}`} className="btn btn-outline" style={{ justifyContent: 'center' }}><Icon name="user" /> Ver Cliente</Link>
              {budget.status === 'pendente' && (
                <button className="btn btn-success" onClick={openApprovalPaymentModal} style={{ justifyContent: 'center' }}>
                  <Icon name="check" /> Aprovar & Informar Pagamento
                </button>
              )}
              {budget.status === 'aprovado' && (
                <>
                  <button className="btn btn-outline" onClick={openApprovalPaymentModal} style={{ justifyContent: 'center' }}>
                    💳 {currentPaymentDisplay ? `Pagamento: ${currentPaymentDisplay}` : 'Selecionar Forma de Pagamento'}
                  </button>
                  <button className="btn btn-success" onClick={createOS} disabled={creatingOS} style={{ justifyContent: 'center' }}>
                    {creatingOS ? 'Gerando OS...' : <><Icon name="wrench" /> Gerar Ordem de Serviço</>}
                  </button>
                </>
              )}
              <button className="btn btn-danger" onClick={handleDelete} style={{ justifyContent: 'center' }}>
                Excluir Orçamento
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Aprovação e Seleção de Forma de Pagamento */}
      {showApproveModal && (
        <div className="modal-overlay" onClick={() => !approving && setShowApproveModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <h3 style={{ marginBottom: 4 }}>
              {budget.status === 'aprovado' ? `Forma de Pagamento — ${budget.code}` : `Aprovar Orçamento ${budget.code}`}
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Selecione qual foi a forma de pagamento efetuada pelo cliente <strong>{budget.client_name}</strong> no valor de{' '}
              <strong style={{ color: 'var(--primary)' }}>{formatCurrency(budget.total)}</strong>:
            </p>

            <form onSubmit={confirmApproveWithPayment}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                {PAYMENT_OPTIONS.map(opt => {
                  const selected = paymentMethod === opt.key;
                  return (
                    <div
                      key={opt.key}
                      onClick={() => setPaymentMethod(opt.key)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        border: selected ? '2px solid var(--primary)' : '1px solid var(--border)',
                        background: selected ? 'rgba(245, 166, 35, 0.14)' : 'var(--bg-input)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14, color: selected ? 'var(--primary)' : 'var(--text-primary)' }}>
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                        {opt.desc}
                      </div>
                    </div>
                  );
                })}
              </div>

              {paymentMethod === 'credito' && (
                <div
                  style={{
                    background: 'rgba(43, 127, 255, 0.08)',
                    border: '1px solid rgba(43, 127, 255, 0.3)',
                    borderRadius: 8,
                    padding: '14px',
                    marginBottom: 16,
                  }}
                >
                  <label style={{ display: 'block', fontWeight: 700, fontSize: 13, marginBottom: 8, color: 'var(--text-primary)' }}>
                    💳 Quantidade de Parcelas no Cartão de Crédito:
                  </label>
                  <select
                    value={creditInstallments}
                    onChange={e => setCreditInstallments(Number(e.target.value))}
                    style={{ width: '100%', fontSize: 14, fontWeight: 600 }}
                  >
                    {Array.from({ length: 12 }, (_, idx) => {
                      const n = idx + 1;
                      const installmentVal = (Number(budget.total) || 0) / n;
                      return (
                        <option key={n} value={n}>
                          {n === 1
                            ? `1x de ${formatCurrency(budget.total)} (Crédito à Vista)`
                            : `Parcelado em ${n}x de ${formatCurrency(installmentVal)}`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="form-actions" style={{ justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowApproveModal(false)}
                  disabled={approving}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-success" disabled={approving}>
                  {approving ? 'Confirmando...' : '✔ Confirmar Aprovação & Pagamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <WhatsappReceiptModal
        isOpen={showWhatsappModal}
        onClose={() => setShowWhatsappModal(false)}
        docType="budget"
        docData={budget}
        company={company}
        customTitle={whatsappModalTitle}
      />

      {showEditModal && (
        <div className="modal-overlay" onClick={() => !savingEdit && setShowEditModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 780 }}>
            <h3>Editar Orçamento {budget.code}</h3>
            <CatalogItemsEditor items={editItems} setItems={setEditItems} title="Itens do Orçamento" />
            <div className="form-grid" style={{ marginTop: 16 }}>
              <div className="form-group">
                <label>Desconto (R$)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0,00"
                  value={editDiscount === 0 || editDiscount === '' ? '' : editDiscount}
                  onChange={e => {
                    const raw = e.target.value.replace(/^0+(?=\d)/, '');
                    setEditDiscount(raw === '' ? '' : Number(raw));
                  }}
                />
              </div>
              <div className="form-group">
                <label>Validade</label>
                <input
                  type="date"
                  value={editValidUntil}
                  onChange={e => setEditValidUntil(e.target.value)}
                />
              </div>
            </div>
            <div className="form-group">
              <label>Observações</label>
              <textarea
                value={editNotes}
                onChange={e => setEditNotes(e.target.value)}
                placeholder="Observações sobre o orçamento..."
              />
            </div>
            <div className="form-actions" style={{ justifyContent: 'space-between' }}>
              <button type="button" className="btn btn-danger" onClick={handleDelete}>
                Excluir Orçamento
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowEditModal(false)} disabled={savingEdit}>
                  Cancelar
                </button>
                <button type="button" className="btn btn-primary" onClick={saveEditBudget} disabled={savingEdit}>
                  {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

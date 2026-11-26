import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Icon from '../components/Icon';
import WhatsappLink from '../components/WhatsappLink';
import WhatsappReceiptModal from '../components/WhatsappReceiptModal';
import CatalogItemsEditor from '../components/CatalogItemsEditor';
import { getWarrantyStatus } from '../lib/warranty';
import { compressPhoto, compressBase64Photo } from '../lib/photoCompression';
import * as firestoreApi from '../lib/firestore';
import * as storage from '../lib/storage';
import { printServiceOrder, downloadServiceOrderPDF } from '../lib/printer';
import { SERVICE_CATALOG, PARTS_CATALOG } from '../lib/catalog';

const statusLabels = {
  aberta: 'Aberta', em_andamento: 'Em Andamento', aguardando_peca: 'Aguard. Peça',
  concluida: 'Concluída', entregue: 'Entregue', cancelada: 'Cancelada'
};
const steeringLabels = { hidraulica: 'Hidráulica', eletrica: 'Elétrica', eletrohidraulica: 'Eletro-hidráulica', mecanica: 'Mecânica' };
const photoPhaseLabels = {
  entrada: 'Entrada',
  durante: 'Durante (Progresso)',
  saida: 'Saída',
};
const photoDefaultLabel = {
  entrada: 'Foto de entrada',
  durante: 'Foto durante o serviço',
  saida: 'Foto de saída',
};

const statusFlow = {
  aberta: ['em_andamento', 'cancelada'],
  em_andamento: ['aguardando_peca', 'concluida', 'cancelada'],
  aguardando_peca: ['em_andamento', 'concluida', 'cancelada'],
  concluida: ['entregue'],
  entregue: [],
  cancelada: []
};

export default function ServiceOrderDetail() {
  const { id } = useParams();
  const { api, user, dataVersion } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [order, setOrder] = useState(null);
  const [company, setCompany] = useState({});
  const [loading, setLoading] = useState(true);
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [logText, setLogText] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showWhatsappModal, setShowWhatsappModal] = useState(false);
  const [whatsappModalTitle, setWhatsappModalTitle] = useState('');
  const [pendingStatusTransition, setPendingStatusTransition] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editItems, setEditItems] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [users, setUsers] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [photoDataUrls, setPhotoDataUrls] = useState({});
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [photoPhase, setPhotoPhase] = useState('entrada');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadOrder = (openPromptAfterLoad = false, promptTitle = '') => {
    api(`/service-orders/${id}`).then(async (data) => {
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
      setOrder(data);
      setLoading(false);
      if (openPromptAfterLoad && data) {
        setPendingStatusTransition(null);
        setWhatsappModalTitle(promptTitle || `OS ${data.code} Finalizada!`);
        setShowWhatsappModal(true);
      }
    }).catch(() => setLoading(false));
  };

  const loadPhotos = async () => {
    try {
      const list = await api(`/photos/${id}`);
      setPhotos(list);
      // Carregar dados das fotos locais (Electron) ou URL do Firestore
      const urls = {};
      for (const p of list) {
        const localName = p.localFilename || p.filename || '';
        if (window.electronAPI && localName) {
          const base64 = await window.electronAPI.readPhoto(localName);
          if (base64) urls[p.id] = `data:image/jpeg;base64,${base64}`;
        } else if (p.url) {
          urls[p.id] = p.url;
        }
      }
      setPhotoDataUrls(urls);
    } catch { }
  };

  useEffect(() => {
    const shouldPrompt = searchParams.get('promptWhatsapp') === '1';
    if (shouldPrompt) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('promptWhatsapp');
      setSearchParams(nextParams, { replace: true });
    }
    loadOrder(shouldPrompt);
    loadPhotos();
    api('/settings').then(data => { if (data) setCompany(data); }).catch(() => {});
  }, [id, dataVersion]);

  useEffect(() => {
    if (import.meta.env.MODE === 'offline') {
      api('/users').then(u => setUsers(u.filter(x => x.active))).catch(() => {});
    }
    return firestoreApi.watchServiceOrderChildren(id, () => {
      loadOrder();
      loadPhotos();
    });
  }, [id]);

  const formatCurrency = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);
  const formatDate = (d) => d ? new Date(d).toLocaleString('pt-BR') : '-';

  const changeStatus = async (status) => {
    if (status === 'concluida' || status === 'entregue') {
      setPendingStatusTransition(status);
      setWhatsappModalTitle(
        status === 'concluida'
          ? `Finalizar OS ${order.code}`
          : `Registrar Entrega — OS ${order.code}`
      );
      setShowWhatsappModal(true);
      return;
    }
    const statusNames = { em_andamento: 'Iniciar Serviço', concluida: 'Concluir', entregue: 'Registrar Entrega', cancelada: 'Cancelar', aguardando_peca: 'Aguardar Peça' };
    if (!confirm(`${statusNames[status] || 'Alterar status'}?`)) return;
    try {
      await api(`/service-orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
      loadOrder();
    } catch (err) { alert(err.message); }
  };

  const applyPendingStatusIfAny = async (paymentPayload = null) => {
    if (!pendingStatusTransition) return;
    await api(`/service-orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({
        status: pendingStatusTransition,
        ...(paymentPayload || {}),
      }),
    });
    setPendingStatusTransition(null);
    loadOrder();
  };

  const addLog = async () => {
    if (!logText.trim()) return;
    try {
      await api(`/service-orders/${id}/logs`, { method: 'POST', body: JSON.stringify({ description: logText }) });
      setLogText('');
      loadOrder();
    } catch (err) { alert(err.message); }
  };

  const openEdit = () => {
    const existingMethod = String(order.payment_method || '').toLowerCase();
    setEditForm({
      assigned_to: order.assigned_to || '',
      assigned_to_name: order.assigned_to_name || order.assignedToName || '',
      diagnosis: order.diagnosis || '',
      services_performed: order.services_performed || '',
      parts_used: order.parts_used || '',
      notes: order.notes || '',
      km_exit: order.km_exit || '',
      priority: order.priority || 'normal',
      payment_method: ['pix', 'debito', 'credito', 'dinheiro'].includes(existingMethod) ? existingMethod : '',
      payment_installments: Number(order.payment_installments) || 1,
    });
    setEditItems(
      order.items?.length
        ? order.items.map(i => ({
            description: i.description || '',
            type: i.type || 'servico',
            quantity: Number(i.quantity) || 1,
            unit_price: Number(i.unit_price) || '',
            status: i.status || 'pendente',
          }))
        : [{ description: '', type: 'servico', quantity: 1, unit_price: '' }]
    );
    setShowEditModal(true);
  };

  const saveEdit = async () => {
    if (savingEdit) return;
    setSavingEdit(true);
    try {
      const validItems = editItems
        .filter(i => i.description && Number(i.unit_price) > 0)
        .map(i => ({
          description: i.description,
          type: i.type || 'servico',
          quantity: Number(i.quantity) || 1,
          unit_price: Number(i.unit_price) || 0,
          status: i.status || 'pendente',
        }));

      await api(`/service-orders/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...editForm,
          items: validItems,
        }),
      });
      setShowEditModal(false);
      loadOrder(true, `OS ${order.code} Atualizada!`);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Photo functions ──
  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files.length) return;
    setUploadingPhoto(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ts = Date.now();
        const fileName = `os-${id}-${ts}-${i}.jpg`;
        
        // Upload para Cloudinary
        const { downloadUrl, storagePath, deleteToken } = await storage.uploadPhotoFile('moreira', id, file, fileName);

        // Salvar localmente também (Electron)
        if (downloadUrl) {
          // Gerar base64 para cache local
          const reader = new FileReader();
          const base64 = await new Promise((resolve) => {
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(file);
          });
          
          if (window.electronAPI) {
            await window.electronAPI.savePhoto(fileName, base64);
          }
        }
        
        // Salvar metadados no Firestore
        await firestoreApi.addPhotoDoc(id, {
          localFilename: fileName,
          url: downloadUrl,
          storagePath: storagePath,
          deleteToken: deleteToken || '',
          originalName: file.name,
          label: photoDefaultLabel[photoPhase] || 'Foto do veículo',
          phase: photoPhase,
          uploadedBy: user?.id || '',
          uploadedByName: user?.name || '',
        });
      }
      loadPhotos();
    } catch (err) { alert(err.message); }
    finally { setUploadingPhoto(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const openCamera = async () => {
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
      streamRef.current = stream;
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream; }, 100);
    } catch (err) {
      alert('Não foi possível acessar a câmera. Verifique as permissões.');
      setShowCamera(false);
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    closeCamera();
    setUploadingPhoto(true);
    try {
      const compressed = await compressBase64Photo(dataUrl);
      const reader = new FileReader();
      const base64 = await new Promise((resolve) => {
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(compressed);
      });
      
      const ts = Date.now();
      const fileName = `os-${id}-${ts}.jpg`;
      
      // Upload para Cloudinary
      const { downloadUrl, storagePath, deleteToken } = await storage.uploadPhotoBase64('moreira', id, dataUrl);

      // Salvar localmente também (Electron)
      if (window.electronAPI) {
        await window.electronAPI.savePhoto(fileName, base64);
      }
      
      await firestoreApi.addPhotoDoc(id, {
        localFilename: fileName,
        url: downloadUrl,
        storagePath: storagePath,
        deleteToken: deleteToken || '',
        originalName: fileName,
        label: photoDefaultLabel[photoPhase] || 'Foto do veículo',
        phase: photoPhase,
        uploadedBy: user?.id || '',
        uploadedByName: user?.name || '',
      });
      
      loadPhotos();
    } catch (err) { alert(err.message); }
    finally { setUploadingPhoto(false); }
  };

  const closeCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    setShowCamera(false);
  };

  const deletePhoto = async (photoId) => {
    if (!confirm('Remover esta foto?')) return;
    try {
      const photo = photos.find(p => p.id === photoId);
      if (photo) {
        await storage.deleteStoredPhoto(photo);
      }
      await firestoreApi.deletePhotoDoc(id, photoId);
      loadPhotos();
    } catch (err) { alert(err.message); }
  };

  const handleDeleteOrder = async () => {
    if (deletingOrder) return;
    if (!confirm(`Deseja realmente excluir a OS ${order?.code || ''} e todas as fotos relacionadas a ela? Esta ação não pode ser desfeita.`)) {
      return;
    }
    setDeletingOrder(true);
    try {
      await api(`/service-orders/${id}`, { method: 'DELETE' });
      setShowEditModal(false);
      navigate('/ordens');
    } catch (err) {
      alert(err.message);
      setDeletingOrder(false);
    }
  };

  if (loading) return <div className="loading">Carregando...</div>;
  if (!order) return <div className="loading">OS não encontrada</div>;

  const nextStatuses = statusFlow[order.status] || [];
  const itemsTotal = order.items?.reduce((sum, i) => sum + i.total, 0) || 0;
  const warrantyInfo = getWarrantyStatus(order);
  const editItemsTotal = editItems.reduce((sum, i) => sum + ((Number(i.quantity) || 0) * (Number(i.unit_price) || 0)), 0);

  return (
    <div>
      <div className="page-header">
        <h2>
          OS {order.code}
          <span className={`badge badge-${order.status}`} style={{ marginLeft: 12, verticalAlign: 'middle' }}>
            {statusLabels[order.status]}
          </span>
          {order.priority !== 'normal' && (
            <span className={`badge badge-${order.priority}`} style={{ marginLeft: 8, verticalAlign: 'middle' }}>
              {order.priority === 'urgente' ? 'Urgente' : 'Alta'}
            </span>
          )}
        </h2>
        <div className="actions">
          <button
            className="btn btn-primary"
            onClick={() => {
              setPendingStatusTransition(null);
              setWhatsappModalTitle(`Enviar Comprovante — OS ${order.code}`);
              setShowWhatsappModal(true);
            }}
            style={{ background: '#25D366', borderColor: '#25D366', color: '#081c10', fontWeight: 700 }}
          >
            📲 Enviar WhatsApp
          </button>
          <button className="btn btn-outline" onClick={() => printServiceOrder(order, company)}>
            <Icon name="printer" /> Imprimir OS
          </button>
          <button className="btn btn-outline" onClick={() => downloadServiceOrderPDF(order, company)}>
            <Icon name="file" /> PDF
          </button>
          {nextStatuses.map(s => (
            <button key={s} className={`btn ${s === 'cancelada' ? 'btn-danger' : s === 'entregue' ? 'btn-success' : 'btn-primary'}`} onClick={() => changeStatus(s)}>
              <Icon name={s === 'em_andamento' ? 'play' : s === 'concluida' ? 'check' : s === 'entregue' ? 'package' : s === 'aguardando_peca' ? 'clock' : 'close'} />
              {s === 'em_andamento' ? 'Iniciar' : s === 'concluida' ? 'Concluir' : s === 'entregue' ? 'Entregar' : s === 'aguardando_peca' ? 'Aguard. Peça' : 'Cancelar'}
            </button>
          ))}
          <button className="btn btn-outline" onClick={openEdit}><Icon name="edit" /> Editar</button>
          <button className="btn btn-danger btn-sm" onClick={handleDeleteOrder} disabled={deletingOrder}>
            {deletingOrder ? 'Excluindo...' : 'Excluir OS'}
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <div>
          {/* Order Info */}
          <div className="card">
            <div className="card-header"><h3>Informações da OS</h3></div>
            <div className="detail-info">
              <div className="info-row"><span className="info-label">Cliente:</span><span className="info-value"><Link to={`/clientes/${order.client_id}`}>{order.client_name}</Link></span></div>
              <div className="info-row"><span className="info-label">WhatsApp:</span><span className="info-value"><WhatsappLink phone={order.client_phone} /></span></div>
              {order.client_address && (
                <div className="info-row">
                  <span className="info-label">Endereço:</span>
                  <span className="info-value">
                    {[order.client_address, order.client_neighborhood, [order.client_city, order.client_state].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}
                  </span>
                </div>
              )}
              <div className="info-row"><span className="info-label">Veículo:</span><span className="info-value">{order.make} {order.model} {order.year} {order.color && `(${order.color})`}</span></div>
              <div className="info-row"><span className="info-label">Placa:</span><span className="info-value">{order.plate || '-'}</span></div>
              <div className="info-row"><span className="info-label">Direção:</span><span className="info-value">{steeringLabels[order.steering_type] || order.steering_type}</span></div>
              <div className="info-row">
                <span className="info-label">Forma de Pagamento:</span>
                <span className="info-value" style={{ fontWeight: 700, color: order.payment_label || order.payment_method ? 'var(--success)' : 'var(--text-muted)' }}>
                  {order.payment_label || firestoreApi.formatPaymentLabel(order.payment_method, order.payment_installments) || 'Não informado'}
                </span>
              </div>
              <div className="info-row">
                <span className="info-label">Garantia:</span>
                <span className="info-value">
                  {warrantyInfo ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontWeight: 700,
                        fontSize: 13.5,
                        background: warrantyInfo.badgeBg,
                        color: warrantyInfo.badgeColor,
                        border: `1px solid ${warrantyInfo.badgeBorder}`,
                      }}
                    >
                      <span>{warrantyInfo.label}</span>
                      {warrantyInfo.detail && (
                        <span style={{ fontWeight: 500, fontSize: 12, opacity: 0.9 }}>
                          • {warrantyInfo.detail}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 15 }}>
                      🛡️ 6 MESES DE GARANTIA em serviços e peças
                    </span>
                  )}
                </span>
              </div>
              <div className="info-row"><span className="info-label">KM Entrada:</span><span className="info-value">{order.km_entry || '-'}</span></div>
              {order.km_exit && <div className="info-row"><span className="info-label">KM Saída:</span><span className="info-value">{order.km_exit}</span></div>}
              {order.budget_code && <div className="info-row"><span className="info-label">Orçamento:</span><span className="info-value"><Link to={`/orcamentos/${order.budget_id}`}>{order.budget_code}</Link></span></div>}
            </div>
          </div>

          {/* Diagnosis & Services */}
          {order.diagnosis && (
            <div className="card">
              <div className="card-header"><h3>Diagnóstico</h3></div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{order.diagnosis}</p>
            </div>
          )}

          {order.services_performed && (
            <div className="card">
              <div className="card-header"><h3>Serviços Realizados</h3></div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{order.services_performed}</p>
            </div>
          )}

          {order.parts_used && (
            <div className="card">
              <div className="card-header"><h3>Peças Utilizadas</h3></div>
              <p style={{ whiteSpace: 'pre-wrap' }}>{order.parts_used}</p>
            </div>
          )}

          {/* Items */}
          {order.items?.length > 0 && (
            <div className="card">
              <div className="card-header"><h3>Itens</h3></div>
              <table>
                <thead><tr><th>Descrição</th><th>Tipo</th><th>Qtd</th><th>Vlr Unit.</th><th>Total</th></tr></thead>
                <tbody>
                  {order.items.map(item => (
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
                  <tr><td colSpan="4" style={{ textAlign: 'right', fontWeight: 700 }}>Total:</td>
                  <td style={{ fontWeight: 700, color: 'var(--gold)' }}>{formatCurrency(itemsTotal)}</td></tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Photos Section */}
          <div className="card">
            <div className="card-header">
              <h3><Icon name="camera" /> Fotos do Veículo</h3>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <select value={photoPhase} onChange={e => setPhotoPhase(e.target.value)} style={{ width: 'auto', padding: '6px 32px 6px 10px', fontSize: 13 }}>
                  <option value="entrada">Entrada</option>
                  <option value="durante">Durante (Progresso)</option>
                  <option value="saida">Saída</option>
                </select>
                <button className="btn btn-outline btn-sm" onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}>
                  <Icon name="upload" /> Arquivo
                </button>
                <button className="btn btn-warning btn-sm" onClick={openCamera} disabled={uploadingPhoto}>
                  <Icon name="camera" /> Câmera
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleFileUpload} />
              </div>
            </div>
            {uploadingPhoto && <div style={{ textAlign: 'center', padding: 12, color: 'var(--gold)' }}>Enviando foto...</div>}
            
            {photos.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <div className="icon"><Icon name="camera" size={34} /></div>
                <p>Nenhuma foto registrada</p>
                <p style={{ fontSize: 12, marginTop: 4 }}>Registre fotos de entrada, durante o progresso do serviço e na saída</p>
              </div>
            ) : (
              <>
                {/* Entrada photos */}
                {photos.filter(p => p.phase === 'entrada').length > 0 && (
                  <div className="photos-section">
                    <h3 style={{ color: 'var(--info)' }}>🔵 Fotos de Entrada</h3>
                    <div className="photos-grid">
                      {photos.filter(p => p.phase === 'entrada').map(photo => (
                        <div key={photo.id} className="photo-card" onClick={() => setLightboxPhoto(photo)}>
                          <img src={photoDataUrls[photo.id] || ''} alt={photo.label} loading="lazy" />
                          <button className="photo-delete" onClick={(e) => { e.stopPropagation(); deletePhoto(photo.id); }}>✕</button>
                          <div className="photo-label">{new Date(photo.createdAt || photo.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* Durante (Progresso) photos */}
                {photos.filter(p => p.phase === 'durante').length > 0 && (
                  <div className="photos-section">
                    <h3 style={{ color: 'var(--warning)' }}>🟡 Fotos Durante o Serviço (Progresso)</h3>
                    <div className="photos-grid">
                      {photos.filter(p => p.phase === 'durante').map(photo => (
                        <div key={photo.id} className="photo-card" onClick={() => setLightboxPhoto(photo)}>
                          <img src={photoDataUrls[photo.id] || ''} alt={photo.label} loading="lazy" />
                          <button className="photo-delete" onClick={(e) => { e.stopPropagation(); deletePhoto(photo.id); }}>✕</button>
                          <div className="photo-label">{new Date(photo.createdAt || photo.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* Saída photos */}
                {photos.filter(p => p.phase === 'saida').length > 0 && (
                  <div className="photos-section">
                    <h3 style={{ color: 'var(--success)' }}>🟢 Fotos de Saída</h3>
                    <div className="photos-grid">
                      {photos.filter(p => p.phase === 'saida').map(photo => (
                        <div key={photo.id} className="photo-card" onClick={() => setLightboxPhoto(photo)}>
                          <img src={photoDataUrls[photo.id] || ''} alt={photo.label} loading="lazy" />
                          <button className="photo-delete" onClick={(e) => { e.stopPropagation(); deletePhoto(photo.id); }}>✕</button>
                          <div className="photo-label">{new Date(photo.createdAt || photo.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Datas</h3>
            <div className="detail-info">
              <div className="info-row"><span className="info-label">Criada:</span><span className="info-value">{formatDate(order.created_at)}</span></div>
              {order.started_at && <div className="info-row"><span className="info-label">Iniciada:</span><span className="info-value">{formatDate(order.started_at)}</span></div>}
              {order.estimated_completion && <div className="info-row"><span className="info-label">Previsão:</span><span className="info-value">{new Date(order.estimated_completion).toLocaleDateString('pt-BR')}</span></div>}
              {order.completed_at && <div className="info-row"><span className="info-label">Concluída:</span><span className="info-value">{formatDate(order.completed_at)}</span></div>}
              {order.delivered_at && <div className="info-row"><span className="info-label">Entregue:</span><span className="info-value">{formatDate(order.delivered_at)}</span></div>}
            </div>
          </div>

          {/* Add Log */}
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Adicionar Observação</h3>
            <textarea value={logText} onChange={e => setLogText(e.target.value)} placeholder="Registrar observação ou atualização..." style={{ minHeight: 60 }} />
            <button className="btn btn-primary btn-sm" onClick={addLog} style={{ marginTop: 8 }}>Registrar</button>
          </div>

          {/* Timeline */}
          <div className="card">
            <h3 style={{ marginBottom: 16 }}>Histórico</h3>
            {order.logs?.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Nenhum registro</p>
            ) : (
              <div className="timeline">
                {order.logs?.map(log => (
                  <div key={log.id} className="timeline-item">
                    <div className="action">{log.user_name}</div>
                    <div className="description">{log.description}</div>
                    <div className="time">{formatDate(log.created_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <WhatsappReceiptModal
        isOpen={showWhatsappModal}
        onClose={() => {
          setPendingStatusTransition(null);
          setShowWhatsappModal(false);
        }}
        docType="os"
        docData={order}
        company={company}
        customTitle={whatsappModalTitle}
        showPaymentSelector={Boolean(pendingStatusTransition === 'concluida' || pendingStatusTransition === 'entregue')}
        onConfirmAction={applyPendingStatusIfAny}
        onDeclineAction={applyPendingStatusIfAny}
      />

      {/* Edit Modal */}
      {showEditModal && (
        <div className="modal-overlay" onClick={() => !savingEdit && setShowEditModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 820 }}>
            <h3>Editar OS {order.code}</h3>

            {/* Itens Financeiros (Peças e Serviços com Recálculo de Total) */}
            <CatalogItemsEditor items={editItems} setItems={setEditItems} title="Serviços e Peças (Itens da OS)" />
            <div style={{ textAlign: 'right', margin: '10px 0 16px', fontSize: 15 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total atualizado da OS: </span>
              <strong style={{ color: 'var(--primary)', fontSize: 17 }}>{formatCurrency(editItemsTotal)}</strong>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Prioridade</label>
                <select value={editForm.priority} onChange={e => setEditForm({...editForm, priority: e.target.value})}>
                  <option value="normal">Normal</option><option value="alta">Alta</option><option value="urgente">Urgente</option>
                </select>
              </div>
              <div className="form-group">
                <label>Forma de Pagamento</label>
                <select
                  value={editForm.payment_method || ''}
                  onChange={e => setEditForm({ ...editForm, payment_method: e.target.value })}
                >
                  <option value="">Não informado</option>
                  <option value="pix">⚡ PIX</option>
                  <option value="debito">💳 Cartão de Débito</option>
                  <option value="credito">💳 Cartão de Crédito</option>
                  <option value="dinheiro">💵 Dinheiro</option>
                </select>
              </div>
              {editForm.payment_method === 'credito' && (
                <div className="form-group">
                  <label>Parcelas no Crédito</label>
                  <select
                    value={editForm.payment_installments || 1}
                    onChange={e => setEditForm({ ...editForm, payment_installments: Number(e.target.value) })}
                  >
                    {Array.from({ length: 12 }, (_, idx) => {
                      const n = idx + 1;
                      return (
                        <option key={n} value={n}>
                          {n === 1 ? '1x (À Vista)' : `Parcelado em ${n}x`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              <div className="form-group">
                <label>KM Saída</label>
                <input value={editForm.km_exit} onChange={e => setEditForm({...editForm, km_exit: e.target.value})} />
              </div>
            </div>

            <div className="form-group">
              <label>Diagnóstico</label>
              <textarea value={editForm.diagnosis} onChange={e => setEditForm({...editForm, diagnosis: e.target.value})} />
            </div>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                <label style={{ margin: 0 }}>Serviços Realizados (Texto Técnico)</label>
                <select
                  value=""
                  onChange={e => {
                    if (!e.target.value) return;
                    const line = `• ${e.target.value}`;
                    const current = (editForm.services_performed || '').trim();
                    setEditForm({
                      ...editForm,
                      services_performed: current ? `${current}\n${line}` : line,
                    });
                  }}
                  style={{ width: 'auto', maxWidth: 280, padding: '4px 28px 4px 10px', fontSize: 12 }}
                >
                  <option value="">+ Inserir serviço da lista...</option>
                  {SERVICE_CATALOG.map(group => (
                    <optgroup key={group.category} label={group.category}>
                      {group.items.map(item => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <textarea value={editForm.services_performed} onChange={e => setEditForm({...editForm, services_performed: e.target.value})} placeholder="Descreva os serviços realizados ou selecione acima..." />
            </div>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                <label style={{ margin: 0 }}>Peças Utilizadas (Texto Técnico)</label>
                <select
                  value=""
                  onChange={e => {
                    if (!e.target.value) return;
                    const line = `• ${e.target.value}`;
                    const current = (editForm.parts_used || '').trim();
                    setEditForm({
                      ...editForm,
                      parts_used: current ? `${current}\n${line}` : line,
                    });
                  }}
                  style={{ width: 'auto', maxWidth: 280, padding: '4px 28px 4px 10px', fontSize: 12 }}
                >
                  <option value="">+ Inserir peça da lista...</option>
                  {PARTS_CATALOG.map(group => (
                    <optgroup key={group.category} label={group.category}>
                      {group.items.map(item => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <textarea value={editForm.parts_used} onChange={e => setEditForm({...editForm, parts_used: e.target.value})} placeholder="Liste as peças utilizadas ou selecione acima..." />
            </div>
            <div className="form-group">
              <label>Observações</label>
              <textarea value={editForm.notes} onChange={e => setEditForm({...editForm, notes: e.target.value})} />
            </div>
            <div className="form-actions" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteOrder}
                disabled={deletingOrder || savingEdit}
              >
                {deletingOrder ? 'Excluindo...' : 'Excluir OS'}
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-outline" onClick={() => setShowEditModal(false)} disabled={savingEdit}>Cancelar</button>
                <button className="btn btn-primary" onClick={saveEdit} disabled={savingEdit}>
                  {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div className="lightbox-overlay" onClick={() => setLightboxPhoto(null)}>
          <img src={photoDataUrls[lightboxPhoto.id] || ''} alt={lightboxPhoto.label} />
        </div>
      )}

      {/* Camera Modal */}
      {showCamera && (
        <div className="modal-overlay" onClick={closeCamera}>
          <div className="modal camera-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <h3><Icon name="camera" /> Capturar Foto ({photoPhaseLabels[photoPhase] || 'Entrada'})</h3>
            <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', borderRadius: 10, background: '#000' }} />
            <div className="camera-controls">
              <button className="btn btn-outline" onClick={closeCamera}>Cancelar</button>
              <button className="btn-capture" onClick={capturePhoto} aria-label="Capturar foto"><Icon name="camera" size={26} /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

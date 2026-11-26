import { useState, useEffect } from 'react';
import { getWhatsappUrl } from './WhatsappLink';
import {
  downloadBudgetPDF,
  downloadServiceOrderPDF,
  buildBudgetWhatsappMessage,
  buildServiceOrderWhatsappMessage,
} from '../lib/printer';
import { formatPaymentLabel } from '../lib/firestore';

export default function WhatsappReceiptModal({
  isOpen,
  onClose,
  docType = 'os', // 'os' | 'budget'
  docData,
  company = {},
  customTitle = '',
  showPaymentSelector = false,
  onConfirmAction = null, // optional async function(paymentPayload) to run before/during confirm
  onDeclineAction = null, // optional async function(paymentPayload) to run when clicking "Não"
}) {
  const [phoneInput, setPhoneInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('pix');
  const [paymentInstallments, setPaymentInstallments] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [sentState, setSentState] = useState(null); // { filename, file, whatsappUrl, message }

  useEffect(() => {
    if (isOpen && docData) {
      setPhoneInput(docData.client_phone || docData.clientPhone || '');
      const existingMethod = String(docData.payment_method || '').toLowerCase();
      setPaymentMethod(['pix', 'debito', 'credito', 'dinheiro'].includes(existingMethod) ? existingMethod : 'pix');
      setPaymentInstallments(Number(docData.payment_installments) || 1);
      setError('');
      setSentState(null);
      setProcessing(false);
    }
  }, [isOpen, docData]);

  if (!isOpen || !docData) return null;

  const clientName = docData.client_name || docData.clientName || 'Cliente';
  const docLabel = docType === 'budget' ? 'Orçamento' : 'Ordem de Serviço';
  const code = docData.code || '';
  const currentPaymentLabel = showPaymentSelector
    ? formatPaymentLabel(paymentMethod, paymentMethod === 'credito' ? paymentInstallments : 1)
    : docData.payment_label || (docData.payment_method ? formatPaymentLabel(docData.payment_method, docData.payment_installments) : '');

  const enrichedDoc = {
    ...docData,
    payment_method: showPaymentSelector ? paymentMethod : docData.payment_method,
    payment_installments: showPaymentSelector ? (paymentMethod === 'credito' ? paymentInstallments : 1) : docData.payment_installments,
    payment_label: currentPaymentLabel,
  };

  const message =
    docType === 'budget'
      ? buildBudgetWhatsappMessage(enrichedDoc)
      : buildServiceOrderWhatsappMessage(enrichedDoc);

  const canNativeShareFile = (file) => {
    try {
      return Boolean(file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] }));
    } catch {
      return false;
    }
  };

  const handleNativeShare = async (file, msg) => {
    if (!canNativeShareFile(file)) return;
    try {
      await navigator.share({
        files: [file],
        title: `${docLabel} ${code} - Moreira Direção e Suspensão`,
        text: msg,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const getPaymentPayload = () => {
    if (!showPaymentSelector) return null;
    const inst = paymentMethod === 'credito' ? Math.max(1, Number(paymentInstallments) || 1) : 1;
    return {
      payment_method: paymentMethod,
      payment_installments: inst,
      payment_label: formatPaymentLabel(paymentMethod, inst),
    };
  };

  const handleConfirm = async () => {
    if (processing) return;
    setError('');

    const whatsappUrl = getWhatsappUrl(phoneInput, message);
    if (!whatsappUrl) {
      setError('Informe um número de WhatsApp válido com DDD (ex: 11999999999) para enviar ao cliente.');
      return;
    }

    const whatsappWindow = window.open('about:blank', '_blank');
    if (whatsappWindow) whatsappWindow.opener = null;

    setProcessing(true);
    try {
      if (onConfirmAction) {
        await onConfirmAction(getPaymentPayload());
      }

      const pdfResult =
        docType === 'budget'
          ? downloadBudgetPDF(enrichedDoc, company)
          : downloadServiceOrderPDF(enrichedDoc, company);

      if (whatsappWindow) {
        whatsappWindow.location.href = whatsappUrl;
      }

      setSentState({
        filename: pdfResult?.filename || `${code || 'Comprovante'}.pdf`,
        file: pdfResult?.file || null,
        whatsappUrl,
        message,
      });
    } catch (err) {
      if (whatsappWindow) whatsappWindow.close();
      setError(err.message || 'Não foi possível concluir a operação.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDecline = async () => {
    if (processing) return;
    setError('');
    setProcessing(true);
    try {
      if (onDeclineAction) {
        await onDeclineAction(getPaymentPayload());
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Não foi possível concluir a operação.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !processing && onClose()}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 550, border: '1px solid rgba(37, 211, 102, 0.35)' }}
      >
        {!sentState ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  background: 'rgba(37, 211, 102, 0.14)',
                  color: '#25D366',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  flexShrink: 0,
                }}
              >
                📲
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 18 }}>
                  {customTitle || `${docLabel} ${code} Finalizado!`}
                </h3>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Envio rápido de comprovante via WhatsApp
                </span>
              </div>
            </div>

            {showPaymentSelector && (
              <div
                style={{
                  background: 'rgba(43, 127, 255, 0.08)',
                  border: '1px solid rgba(43, 127, 255, 0.28)',
                  borderRadius: 8,
                  padding: '12px 14px',
                  marginBottom: 12,
                }}
              >
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>
                  💳 Qual foi a forma de pagamento efetuada?
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {[
                    { key: 'pix', label: '⚡ PIX' },
                    { key: 'debito', label: '💳 Débito' },
                    { key: 'credito', label: '💳 Crédito' },
                    { key: 'dinheiro', label: '💵 Dinheiro' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`btn btn-sm ${paymentMethod === opt.key ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setPaymentMethod(opt.key)}
                      style={{ justifyContent: 'center', padding: '7px 6px' }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {paymentMethod === 'credito' && (
                  <div style={{ marginTop: 10 }}>
                    <label style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Parcelamento no Crédito:</label>
                    <select
                      value={paymentInstallments}
                      onChange={(e) => setPaymentInstallments(Number(e.target.value))}
                      style={{ width: '100%' }}
                    >
                      {Array.from({ length: 12 }, (_, idx) => {
                        const n = idx + 1;
                        return (
                          <option key={n} value={n}>
                            {n === 1 ? '1x (Crédito à Vista)' : `Parcelado em ${n}x`}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                background: 'rgba(245, 166, 35, 0.08)',
                border: '1px solid rgba(245, 166, 35, 0.25)',
                borderRadius: 8,
                padding: '12px 14px',
                marginBottom: 12,
              }}
            >
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
                Gostaria de enviar para o cliente <span style={{ color: 'var(--primary)' }}>{clientName}</span>?
              </p>
              <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Ao clicar em <strong>SIM</strong>, o PDF do comprovante será baixado automaticamente para anexo e o{' '}
                <strong>WhatsApp</strong> será aberto (no PC ou celular) com o resumo do arquivo e agradecimento da{' '}
                <strong>MOREIRA DIREÇÃO E SUSPENSÃO</strong>.
              </p>
            </div>

            <div className="form-group" style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 12 }}>WhatsApp do Cliente (com DDD)</label>
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Ex: 11999999999"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12 }}>Prévia da mensagem automática</label>
              <div
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: '10px 12px',
                  fontSize: 12,
                  whiteSpace: 'pre-wrap',
                  maxHeight: 140,
                  overflowY: 'auto',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.4,
                }}
              >
                {message}
              </div>
            </div>

            {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}

            <div className="form-actions" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleDecline}
                disabled={processing}
              >
                {processing ? 'Aguarde...' : 'Não'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirm}
                disabled={processing}
                style={{ background: '#25D366', borderColor: '#25D366', color: '#081c10', fontWeight: 700 }}
              >
                {processing ? 'Preparando envio...' : 'Sim, enviar no WhatsApp'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ textAlign: 'center', padding: '6px 0 12px' }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  background: 'rgba(37, 211, 102, 0.16)',
                  color: '#25D366',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 26,
                  margin: '0 auto 12px',
                }}
              >
                ✔
              </div>
              <h3 style={{ marginBottom: 6 }}>WhatsApp Aberto & PDF Gerado!</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 14 }}>
                O arquivo <strong>{sentState.filename}</strong> foi baixado no seu dispositivo e a conversa com{' '}
                <strong>{clientName}</strong> foi aberta com a mensagem pronta.
              </p>

              <div
                style={{
                  background: 'rgba(37, 211, 102, 0.08)',
                  border: '1px solid rgba(37, 211, 102, 0.28)',
                  borderRadius: 8,
                  padding: '10px 14px',
                  fontSize: 12.5,
                  color: 'var(--text-primary)',
                  textAlign: 'left',
                  marginBottom: 16,
                  lineHeight: 1.45,
                }}
              >
                📎 <strong>Como anexar o PDF:</strong> Na janela do WhatsApp que abriu, clique no ícone de anexo (<strong>+</strong> ou clipe) — ou simplesmente <strong>arraste o arquivo {sentState.filename}</strong> da barra de downloads do navegador direto para a conversa!
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {canNativeShareFile(sentState.file) && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleNativeShare(sentState.file, sentState.message)}
                    style={{ justifyContent: 'center', background: '#25D366', borderColor: '#25D366', color: '#081c10', fontWeight: 700 }}
                  >
                    📎 Compartilhar Arquivo PDF Direto no App (Celular)
                  </button>
                )}
                <a
                  href={sentState.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                  style={{ justifyContent: 'center' }}
                >
                  💬 Reabrir Conversa no WhatsApp
                </a>
              </div>
            </div>

            <div className="form-actions" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Concluir e Fechar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

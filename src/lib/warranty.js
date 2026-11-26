/**
 * Calcula o status da garantia de 6 meses de uma Ordem de Serviço.
 */
export function getWarrantyStatus(order) {
  if (!order) return null;

  const isFinished = ['concluida', 'entregue'].includes(order.status);
  if (!isFinished) {
    if (order.status === 'cancelada') return null;
    return {
      state: 'pending',
      shortLabel: '6 meses após conclusão',
      label: '🛡️ Garantia de 6 meses (inicia na conclusão do serviço)',
      detail: '',
      badgeBg: 'rgba(245, 166, 35, 0.12)',
      badgeColor: 'var(--primary)',
      badgeBorder: 'rgba(245, 166, 35, 0.3)',
    };
  }

  const baseRaw = order.delivered_at || order.deliveredAt || order.completed_at || order.completedAt || order.created_at || order.createdAt;
  if (!baseRaw) return null;

  const startDate = new Date(baseRaw);
  if (Number.isNaN(startDate.getTime())) return null;

  const expiresAt = new Date(startDate.getTime());
  expiresAt.setMonth(expiresAt.getMonth() + 6);

  const now = new Date();
  const diffMs = expiresAt.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const expiresAtStr = expiresAt.toLocaleDateString('pt-BR');

  if (daysRemaining > 30) {
    return {
      state: 'active',
      daysRemaining,
      expiresAtStr,
      shortLabel: `Em garantia até ${expiresAtStr} (${daysRemaining}d)`,
      label: `🟢 Em Garantia até ${expiresAtStr}`,
      detail: `Restam ${daysRemaining} dias (prazo de 6 meses)`,
      badgeBg: 'rgba(34, 197, 94, 0.14)',
      badgeColor: '#22c55e',
      badgeBorder: 'rgba(34, 197, 94, 0.35)',
    };
  }

  if (daysRemaining > 0) {
    return {
      state: 'expiring',
      daysRemaining,
      expiresAtStr,
      shortLabel: `Garantia vence em ${daysRemaining}d (${expiresAtStr})`,
      label: `🟡 Garantia vence em ${expiresAtStr}`,
      detail: `Restam apenas ${daysRemaining} ${daysRemaining === 1 ? 'dia' : 'dias'}`,
      badgeBg: 'rgba(245, 158, 11, 0.16)',
      badgeColor: '#f59e0b',
      badgeBorder: 'rgba(245, 158, 11, 0.4)',
    };
  }

  return {
    state: 'expired',
    daysRemaining: 0,
    expiresAtStr,
    shortLabel: `Garantia encerrada (${expiresAtStr})`,
    label: `⚪ Garantia de 6 meses encerrada em ${expiresAtStr}`,
    detail: 'Prazo de garantia concluído',
    badgeBg: 'rgba(148, 163, 184, 0.12)',
    badgeColor: '#94a3b8',
    badgeBorder: 'rgba(148, 163, 184, 0.28)',
  };
}

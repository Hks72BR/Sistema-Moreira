const fs = require('fs');
const path = require('path');

// 1. Read the logo image as Base64
const logoPath = 'C:\\Users\\higor\\.gemini\\antigravity\\brain\\32e2fe72-b8c9-449d-a970-fc530f1dea9e\\.user_uploaded\\media_1792708824650_69dcb634.png';
let logoBase64 = '';
if (fs.existsSync(logoPath)) {
  const buf = fs.readFileSync(logoPath);
  logoBase64 = `data:image/png;base64,${buf.toString('base64')}`;
} else {
  console.warn('Logo not found at path:', logoPath);
}

// 2. Generate clean, white, ultra-professional 1-page A4 HTML (No financial values)
const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Nota Técnica de Atualizações - HRDJ TECH</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      background: #f1f5f9;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
      color: #1e293b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .page {
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 12mm 15mm 10mm 15mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-sizing: border-box;
      position: relative;
      overflow: hidden;
    }

    /* HEADER */
    .header-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 10px;
    }

    .brand-section {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .logo-container {
      width: 58px;
      height: 58px;
      background: #090d16;
      border-radius: 8px;
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #1e293b;
      box-shadow: 0 1px 3px rgba(0,0,0,0.12);
    }

    .logo-container img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }

    .brand-titles h1 {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: #0f172a;
      line-height: 1.1;
    }

    .brand-titles p {
      font-size: 10px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-top: 3px;
    }

    .doc-meta {
      text-align: right;
    }

    .doc-badge {
      display: inline-block;
      background: #0f172a;
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.8px;
      padding: 5px 12px;
      border-radius: 4px;
      text-transform: uppercase;
      margin-bottom: 5px;
    }

    .doc-numbers {
      font-size: 10.5px;
      color: #475569;
      line-height: 1.45;
    }

    .doc-numbers strong {
      color: #0f172a;
    }

    /* PARTIES BOX */
    .parties-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 12px;
    }

    .party-card {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      padding: 9px 12px;
    }

    .party-card.highlight {
      border-left: 4px solid #0284c7;
    }

    .party-card.primary {
      border-left: 4px solid #0f172a;
    }

    .party-role {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #64748b;
      margin-bottom: 2px;
    }

    .party-name {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
    }

    .party-desc {
      font-size: 10px;
      color: #475569;
      margin-top: 2px;
      line-height: 1.4;
    }

    /* SERVICES TABLE */
    .table-section {
      margin-top: 12px;
    }

    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #0f172a;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .section-title span {
      font-size: 9.5px;
      font-weight: 600;
      color: #64748b;
      text-transform: none;
    }

    table.services-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
    }

    table.services-table th {
      background: #0f172a;
      color: #ffffff;
      font-weight: 600;
      text-transform: uppercase;
      font-size: 9px;
      letter-spacing: 0.5px;
      padding: 7px 10px;
      text-align: left;
    }

    table.services-table th.center {
      text-align: center;
    }

    table.services-table th.right {
      text-align: right;
    }

    table.services-table td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: middle;
      color: #334155;
      line-height: 1.38;
    }

    table.services-table tr:nth-child(even) {
      background: #f8fafc;
    }

    table.services-table td.center {
      text-align: center;
    }

    table.services-table td.right {
      text-align: right;
      font-weight: 700;
      color: #0f172a;
    }

    .item-title {
      font-weight: 700;
      color: #0f172a;
      font-size: 10.5px;
      display: block;
    }

    .item-desc {
      font-size: 9.5px;
      color: #64748b;
      margin-top: 2px;
      display: block;
    }

    .status-pill {
      display: inline-block;
      background: #dcfce7;
      color: #166534;
      border: 1px solid #86efac;
      font-size: 8.5px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 12px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .module-pill {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      border: 1px solid #bae6fd;
      font-size: 8.5px;
      font-weight: 700;
      padding: 2.5px 7px;
      border-radius: 4px;
      text-transform: uppercase;
    }

    /* MIGRATION METRICS CALLOUT */
    .metrics-callout {
      margin-top: 10px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
      padding: 8px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .metrics-title {
      font-size: 10px;
      font-weight: 700;
      color: #166534;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .metrics-list {
      display: flex;
      gap: 14px;
      font-size: 10px;
      color: #15803d;
    }

    .metrics-list strong {
      color: #14532d;
    }

    /* SUMMARY & DEPLOYMENT ROW */
    .fin-row {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 12px;
      margin-top: 12px;
    }

    .payment-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      background: #f8fafc;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .payment-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #0f172a;
      margin-bottom: 5px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .payment-info {
      font-size: 10px;
      color: #334155;
      line-height: 1.5;
    }

    .payment-info strong {
      color: #0f172a;
    }

    .total-box {
      border: 1.5px solid #0f172a;
      border-radius: 6px;
      background: #ffffff;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #475569;
      margin-bottom: 4px;
    }

    .total-row.discount {
      color: #16a34a;
      font-weight: 600;
    }

    .total-row.final {
      border-top: 1.5px solid #0f172a;
      padding-top: 6px;
      margin-top: 5px;
      margin-bottom: 0;
      align-items: center;
    }

    .total-row.final .label {
      font-size: 10.5px;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .total-row.final .val {
      font-size: 13px;
      font-weight: 800;
      color: #166534;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid #86efac;
    }

    /* TERMS & SIGNATURES */
    .terms-section {
      margin-top: 12px;
      border-top: 1px dashed #cbd5e1;
      padding-top: 10px;
    }

    .terms-text {
      font-size: 9px;
      color: #64748b;
      line-height: 1.45;
      text-align: justify;
      margin-bottom: 22px;
    }

    .signatures-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 35px;
    }

    .sign-box {
      text-align: center;
    }

    .sign-line {
      border-top: 1px solid #475569;
      margin-bottom: 5px;
    }

    .sign-name {
      font-size: 10.5px;
      font-weight: 700;
      color: #0f172a;
    }

    .sign-role {
      font-size: 9px;
      color: #64748b;
    }

    /* FOOTER */
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
      margin-top: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8.5px;
      color: #94a3b8;
    }
  </style>
</head>
<body>

  <div class="page">
    <div>
      <!-- HEADER -->
      <div class="header-bar">
        <div class="brand-section">
          <div class="logo-container">
            ${logoBase64 ? `<img src="${logoBase64}" alt="HRDJ TECH Logo">` : ''}
          </div>
          <div class="brand-titles">
            <h1>HRDJ TECH</h1>
            <p>Engenharia de Software & Soluções em Tecnologia</p>
          </div>
        </div>

        <div class="doc-meta">
          <div class="doc-badge">Relatório Técnico de Atualizações</div>
          <div class="doc-numbers">
            <div>Documento Nº: <strong>REL-2026/015</strong></div>
            <div>Data de Entrega: <strong>06/11/2026</strong> | Versão: <strong>v1.2.0 (Produção)</strong></div>
          </div>
        </div>
      </div>

      <!-- PARTIES -->
      <div class="parties-grid">
        <div class="party-card primary">
          <div class="party-role">Responsável Técnico / Desenvolvimento</div>
          <div class="party-name">HRDJ TECH</div>
          <div class="party-desc">
            Desenvolvimento de Aplicações Web, Arquitetura de Dados & Suporte<br>
            Engenheiro Responsável: Higor • Manutenção Evolutiva & Segurança
          </div>
        </div>

        <div class="party-card highlight">
          <div class="party-role">Cliente / Sistema Homologado</div>
          <div class="party-name">Moreira Direções Hidráulicas</div>
          <div class="party-desc">
            Sistema: <strong>Moreira Direções APP</strong> (<code>moreira-direcoes.web.app</code>)<br>
            Localidade: São Paulo - SP • Ambiente em Nuvem (Google Firebase)
          </div>
        </div>
      </div>

      <!-- UPDATES TABLE -->
      <div class="table-section">
        <div class="section-title">
          <span>Relação de Melhorias, Novas Funcionalidades & Atualizações Realizadas</span>
          <span>Ciclo de Evolução: Outubro / Novembro 2026</span>
        </div>

        <table class="services-table">
          <thead>
            <tr>
              <th style="width: 5%;" class="center">Item</th>
              <th style="width: 63%;">Descrição Técnica das Atualizações Implementadas</th>
              <th style="width: 16%;" class="center">Módulo</th>
              <th style="width: 16%;" class="center">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="center">01</td>
              <td>
                <span class="item-title">Catálogo Completo de Marcas e Modelos com Mini-Logos Oficiais</span>
                <span class="item-desc">Inclusão de base com 38 montadoras e +650 modelos nacionais e importados, seletor inteligente com busca rápida e exibição da logo da marca na ficha de veículos do cliente.</span>
              </td>
              <td class="center"><span class="module-pill">Veículos & Clientes</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
            <tr>
              <td class="center">02</td>
              <td>
                <span class="item-title">Acesso Rápido em 1 Clique (Simplificação da Tela de Login)</span>
                <span class="item-desc">Remoção do campo de digitação manual de nome do operador na tela inicial, permitindo entrada direta e imediata pelo botão único "Entrar no Sistema".</span>
              </td>
              <td class="center"><span class="module-pill">Acesso & Login</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
            <tr>
              <td class="center">03</td>
              <td>
                <span class="item-title">Padronização das Impressões e PDFs (Endereço, Telefone e Layout Limpo)</span>
                <span class="item-desc">Inclusão automática do endereço completo e telefone do cliente nos Orçamentos e O.S. impressos, além da remoção dos blocos "Responsável Técnico", "Equipe" e "Informações da OS".</span>
              </td>
              <td class="center"><span class="module-pill">Impressão & PDF</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
            <tr>
              <td class="center">04</td>
              <td>
                <span class="item-title">Cláusula e Selo de 6 Meses de Garantia nas Notas Impressas</span>
                <span class="item-desc">Adição de destaque visual e termo de 6 (seis) meses de garantia nos serviços e peças em todas as vias impressas e arquivos PDF de Orçamentos e Ordens de Serviço.</span>
              </td>
              <td class="center"><span class="module-pill">Orçamentos & O.S.</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
            <tr>
              <td class="center">05</td>
              <td>
                <span class="item-title">Refatoração e Saneamento da Base de Dados Migrada (São Paulo - SP / DDD 11)</span>
                <span class="item-desc">Revisão integral de 2.065 clientes e 3.520 O.S. históricas: atualização de cidade para São Paulo/SP (e municípios vizinhos da Zona Sul), correção de DDD para 11 e preservação de todos os endereços.</span>
              </td>
              <td class="center"><span class="module-pill">Banco de Dados</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
            <tr>
              <td class="center">06</td>
              <td>
                <span class="item-title">Bloqueio por Senha Criptografada e Timeout Automático no Financeiro</span>
                <span class="item-desc">Proteção da aba Financeiro com senha validada via hash SHA-256 no Firebase (sem exposição no código), contador de bloqueio automático por inatividade (3 min) e botão "Bloquear".</span>
              </td>
              <td class="center"><span class="module-pill">Segurança & Caixa</span></td>
              <td class="center"><span class="status-pill">✔ Concluído</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MIGRATION CALLOUT -->
      <div class="metrics-callout">
        <div class="metrics-title">
          <span>✔</span> Base de Dados Revisada e Sincronizada em São Paulo (SP):
        </div>
        <div class="metrics-list">
          <div><strong>2.065</strong> Clientes (DDD 11 / SP)</div>
          <div><strong>3.374</strong> Veículos</div>
          <div><strong>3.520</strong> O.S. Sincronizadas</div>
          <div><strong>+650</strong> Modelos no Catálogo</div>
        </div>
      </div>

      <!-- TECHNICAL SUMMARY ROW (NO FINANCIAL VALUES) -->
      <div class="fin-row">
        <div class="payment-box">
          <div class="payment-title">Informações de Implantação & Ambiente</div>
          <div class="payment-info">
            <div>Endereço de Acesso: <strong>https://moreira-direcoes.web.app</strong></div>
            <div>Infraestrutura: <strong>Google Cloud Firestore & Firebase Hosting (SSL)</strong></div>
            <div>Segurança Financeira: <strong>Criptografia SHA-256 + Bloqueio por Inatividade</strong></div>
            <div>Disponibilidade: <strong>Implantado e ativo em todos os dispositivos da oficina.</strong></div>
          </div>
        </div>

        <div class="total-box">
          <div class="total-row">
            <span>Total de Atualizações Entregues:</span>
            <strong>06 Módulos / Melhorias</strong>
          </div>
          <div class="total-row">
            <span>Registros Auditados e Atualizados:</span>
            <span>5.585 documentos</span>
          </div>
          <div class="total-row discount">
            <span>Integridade dos Dados:</span>
            <span>100% Verificada</span>
          </div>
          <div class="total-row final">
            <span class="label">Situação da Entrega:</span>
            <span class="val">PUBLICADO EM PRODUÇÃO</span>
          </div>
        </div>
      </div>
    </div>

    <!-- TERMS & SIGNATURES -->
    <div>
      <div class="terms-section">
        <p class="terms-text">
          Declaramos para os devidos fins que todas as atualizações evolutivas, adequações de impressão, proteções de segurança do módulo financeiro e refatorações de banco de dados descritas neste relatório técnico foram testadas, homologadas e publicadas em produção para a contratante <strong>Moreira Direções Hidráulicas</strong>.
        </p>

        <div class="signatures-grid">
          <div class="sign-box">
            <div class="sign-line"></div>
            <div class="sign-name">HRDJ TECH</div>
            <div class="sign-role">Desenvolvimento & Suporte Técnico</div>
          </div>

          <div class="sign-box">
            <div class="sign-line"></div>
            <div class="sign-name">Moreira Direções Hidráulicas</div>
            <div class="sign-role">Cliente • Ciência das Atualizações</div>
          </div>
        </div>
      </div>

      <!-- FOOTER -->
      <div class="footer">
        <div>HRDJ TECH • Soluções em Tecnologia & Software • Todos os direitos reservados</div>
        <div>Relatório Técnico de Atualizações • REL-2026/015</div>
      </div>
    </div>
  </div>

</body>
</html>
`;

const outputPath = path.resolve(__dirname, '../docs/relatorio-atualizacoes-moreira.html');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, html, 'utf-8');
console.log('Successfully written clean 1-page Updates HTML to:', outputPath);

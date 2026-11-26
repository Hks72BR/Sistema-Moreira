const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

// First run the builder to ensure latest HTML
require('./build-updates-report.cjs');

app.whenReady().then(async () => {
  const htmlPath = path.resolve(__dirname, '../docs/relatorio-atualizacoes-moreira.html');
  const win = new BrowserWindow({
    width: 794,
    height: 1123,
    show: false,
    webPreferences: {
      offscreen: true
    }
  });

  await win.loadFile(htmlPath);

  const measurements = await win.webContents.executeJavaScript(`
    (() => {
      const page = document.querySelector('.page');
      return {
        scrollHeight: page.scrollHeight,
        clientHeight: page.clientHeight,
        offsetHeight: page.offsetHeight,
        bodyScrollHeight: document.body.scrollHeight
      };
    })()
  `);
  console.log('Page measurements:', measurements);

  const pdfBuffer = await win.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { marginType: 'none' },
    preferCSSPageSize: true
  });

  const dest1 = 'C:\\Users\\higor\\Desktop\\Relatorio-de-Atualizacoes-Moreira-Direcoes-HRDJ-TECH.pdf';
  const dest2 = path.resolve(__dirname, '../Relatorio-de-Atualizacoes-Moreira-Direcoes-HRDJ-TECH.pdf');

  for (const dest of [dest1, dest2]) {
    try {
      fs.writeFileSync(dest, pdfBuffer);
      console.log('SUCCESS! PDF written to:', dest);
    } catch (err) {
      console.warn('Could not write to:', dest, err.message);
    }
  }

  try {
    const image = await win.webContents.capturePage();
    const previewPath = path.resolve(__dirname, '../docs/previews/preview-updates-report.png');
    fs.mkdirSync(path.dirname(previewPath), { recursive: true });
    fs.writeFileSync(previewPath, image.toPNG());
    console.log('Preview image saved to:', previewPath);
  } catch (err) {
    console.warn('Preview write error:', err.message);
  }

  app.quit();
});

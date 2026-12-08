// Recebe um arquivo em base64 e envia para o Notion (File Upload API).
// Devolve o id do upload, que o app anexa numa propriedade "Arquivos" de uma página.
// Limite prático: ~3 MB por arquivo (o Vercel aceita no máximo 4,5 MB por requisição).
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ message: 'Use POST' });

  const NOTION_TOKEN = process.env.NOTION_TOKEN;
  const { filename, contentType, data } = req.body || {};
  if (!filename || !data) return res.status(400).json({ message: 'Arquivo ausente' });

  const headers = {
    'Authorization': `Bearer ${NOTION_TOKEN}`,
    'Notion-Version': '2022-06-28',
  };

  try {
    // 1) cria o upload
    const criar = await fetch('https://api.notion.com/v1/file_uploads', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'single_part', filename, content_type: contentType || 'application/octet-stream' }),
    });
    const up = await criar.json();
    if (!criar.ok) return res.status(criar.status).json(up);

    // 2) envia o conteúdo
    const buffer = Buffer.from(data, 'base64');
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: contentType || 'application/octet-stream' }), filename);
    const enviar = await fetch(`https://api.notion.com/v1/file_uploads/${up.id}/send`, {
      method: 'POST',
      headers,
      body: form,
    });
    const enviado = await enviar.json();
    if (!enviar.ok) return res.status(enviar.status).json(enviado);

    return res.status(200).json({ id: up.id, status: enviado.status, filename });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

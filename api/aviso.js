// Guarda o e-mail de quem quer ser avisado quando o Ato 2 sair.
// Usa o Supabase do jogo quando as variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY
// estão configuradas na Vercel. Sem elas, só registra no log (modo de teste).

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false });
  }

  const corpo = typeof req.body === 'string' ? safeJson(req.body) : (req.body || {});
  const email = String(corpo.email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) return res.status(400).json({ ok: false, erro: 'email_invalido' });

  const registro = {
    email,
    nome: String(corpo.nome || '').slice(0, 60) || null,
    casa: String(corpo.casa || '').slice(0, 60) || null,
    origem: 'fim_ato1'
  };

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    console.log('aviso (sem banco configurado):', registro.email);
    return res.status(200).json({ ok: true, guardado: false });
  }

  const r = await fetch(`${url}/rest/v1/avisos`, {
    method: 'POST',
    headers: {
      apikey: chave,
      Authorization: `Bearer ${chave}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal'
    },
    body: JSON.stringify(registro)
  });
  if (!r.ok && r.status !== 409) {
    console.error('falha ao guardar aviso', r.status, await r.text());
    return res.status(502).json({ ok: false });
  }
  return res.status(200).json({ ok: true, guardado: true });
}

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }

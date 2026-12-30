// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: yellow; icon-glyph: moon;

// Planner 2027: widgets do iPhone, dentro do app gratuito Scriptable.
// Só lê a cópia que o computador manda para o SEU Supabase. A senha não fica guardada.
// Na tela inicial: pequeno mostra o agora, médio e grande mostram o dia.
// Para ver os prazos, segure o widget, "Editar widget", e escreva prazos em Parameter.

const COR = { noite: '#071A1F', texto: '#E8EEEA', palido: '#E9DDB9', mudo: '#A3B8B6', ouro: '#D9B66F', latao: '#9A8450', hora: '#7D9B98' };
const NOME = 'planner-2027', DE = 7 * 60, ATE = 22 * 60;
const cor = (c, a = 1) => new Color(c, a);
const voz = (t) => new Font('Georgia', t), italico = (t) => new Font('Georgia-Italic', t), sans = (t) => Font.systemFont(t), forte = (t) => Font.semiboldSystemFont(t);

// ---- As contas do dia. Iguais às do aplicativo Android, e um teste compara as duas.
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const hora = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const diferenca = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 864e5);
const somar = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const lido = (d) => `${+d.slice(8)} de ${MES[+d.slice(5, 7) - 1]}`;
function relativo(d, hoje) {
  if (!d || d.length !== 10) return '';
  const n = diferenca(hoje, d);
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 1 && n < 7 ? SEMANA[new Date(`${d}T12:00:00Z`).getUTCDay()] : lido(d);
}
function relogio(quando = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(quando).map((x) => [x.type, x.value]));
  return { hoje: `${p.year}-${p.month}-${p.day}`, minuto: (+p.hour % 24) * 60 + +p.minute };
}
function diaDe(resumo, entrou, lidoEm, hoje, minuto) {
  const d = { hoje, minuto, itens: [], amanha: [], prazos: [], atual: null, proximo: null, falta: '', faltaDetalhe: '', titulo: '', detalhe: '', depois: '', aviso: '', velha: '' };
  if (!resumo) return { ...d, falta: entrou ? 'Ainda sem cópia' : 'Planner 2027', faltaDetalhe: entrou ? 'Abra o Planner no computador.' : 'Toque para entrar.' };
  const ler = (x) => (x?.i ?? []).filter((i) => i.f > i.i), meu = (resumo.dias ?? []).find((x) => x.d === hoje);
  if (!meu) return { ...d, falta: 'Cópia antiga', faltaDetalhe: 'Abra o Planner no computador.' };
  d.itens = ler(meu);
  d.amanha = ler(resumo.dias.find((x) => x.d === somar(hoje, 1)));
  d.atual = d.itens.find((i) => i.i <= minuto && i.f > minuto) ?? null;
  d.proximo = d.itens.find((i) => i.i > minuto) ?? null;
  d.titulo = d.atual ? d.atual.t : 'Livre';
  d.detalhe = d.atual ? `até ${hora(d.atual.f)}` : d.proximo ? `até ${hora(d.proximo.i)}` : 'hoje';
  d.depois = d.proximo ? `${hora(d.proximo.i)} ${d.proximo.t}` : d.amanha.length ? `Amanhã, ${hora(d.amanha[0].i)} ${d.amanha[0].t}` : '';
  d.prazos = (resumo.prazos ?? []).filter((p) => p.d?.length === 10).map((p) => ({ ...p, dias: diferenca(hoje, p.d) }));
  if (resumo.aviso?.em === hoje) d.aviso = `Não cabe tudo até ${relativo(resumo.aviso.ate, hoje)}`;
  if (lidoEm && diferenca(lidoEm, hoje) >= 2) d.velha = `Cópia de ${+lidoEm.slice(8)}/${+lidoEm.slice(5, 7)}`;
  return d;
}
const ateMudar = (d) => Math.max(1, Math.min(30, 1440 - d.minuto, ...d.itens.flatMap((i) => [i.i, i.f]).filter((m) => m > d.minuto).map((m) => m - d.minuto)));
const agoraFalado = (d) => (d.falta ? `${d.falta}. ${d.faltaDetalhe}` : `${d.titulo} ${d.detalhe}.${d.depois && ` Depois, ${d.depois}.`}${d.aviso && ` ${d.aviso}.`}`);
const prazosFalado = (d) => (d.falta ? `${d.falta}. ${d.faltaDetalhe}` : !d.prazos.length ? 'Nenhum prazo.' : `Prazos. ${d.prazos.map((p) => `${p.t}, ${relativo(p.d, d.hoje)}. `).join('')}${d.aviso}`.trim());

// ---- A entrada fica no Keychain do iPhone, e a última cópia num arquivo só deste app.
const fm = FileManager.local(), ARQUIVO = fm.joinPath(fm.libraryDirectory(), `${NOME}.json`);
const lerJson = (f) => { try { return JSON.parse(f()); } catch { return null; } };
const guardada = () => lerJson(() => (Keychain.contains(NOME) ? Keychain.get(NOME) : 'null'));
const guardar = (e) => Keychain.set(NOME, JSON.stringify(e));
const copia = () => lerJson(() => (fm.fileExists(ARQUIVO) ? fm.readString(ARQUIVO) : 'null'));

/** Só um projeto do Supabase, e nunca com a chave secreta. */
function projetoDoTexto(texto) {
  const q = Object.fromEntries((String(texto).trim().split('?')[1] ?? '').split('&').map((x) => { const [k, v = ''] = x.split('='); try { return [k, decodeURIComponent(v)]; } catch { return [k, '']; } }));
  const url = (q.u ?? '').replace(/\/+$/, ''), chave = q.k ?? '';
  return /^https:\/\/[a-z0-9]{10,40}\.supabase\.co$/.test(url) && /^[\w.-]{20,600}$/.test(chave) && !chave.startsWith('sb_secret_') ? { url, chave } : null;
}
async function pedir(e, caminho, corpo) {
  const r = new Request(e.url + caminho);
  r.timeoutInterval = 15;
  r.onRedirect = () => null;
  r.headers = { apikey: e.chave, 'Content-Type': 'application/json', ...(!corpo && { Authorization: `Bearer ${e.acesso}` }) };
  if (corpo) { r.method = 'POST'; r.body = JSON.stringify(corpo); }
  const texto = await r.loadString();
  return { codigo: r.response.statusCode, json: lerJson(() => texto) };
}
const comEntrada = (e, j) => ({ ...e, renova: j.refresh_token, acesso: j.access_token, ate: Date.now() + (j.expires_in - 60) * 1000 });
async function renovar(e) {
  const r = await pedir(e, '/auth/v1/token?grant_type=refresh_token', { refresh_token: e.renova });
  if (r.codigo === 200 && r.json?.refresh_token) { const nova = comEntrada(e, r.json); guardar(nova); return nova; }
  if (r.codigo < 400 || r.codigo >= 500 || r.codigo === 429 || r.codigo === 408) return null;
  // Cada código só vale uma vez. Outro widget pode ter usado este agora mesmo e já guardado o seguinte.
  const outra = guardada();
  if (outra && outra.renova !== e.renova) return outra;
  if (outra) Keychain.remove(NOME);
  return null;
}
async function atualizar() {
  try {
    let e = guardada();
    if (!e) return;
    if (!e.acesso || e.ate < Date.now()) e = await renovar(e);
    if (!e) return;
    const caminho = '/rest/v1/copias?select=resumo:dados-%3Eresumo&limit=1';
    let r = await pedir(e, caminho);
    if (r.codigo === 401) { e = await renovar(e); if (!e) return; r = await pedir(e, caminho); }
    const resumo = r.codigo === 200 && Array.isArray(r.json) ? r.json[0]?.resumo : null;
    if (resumo?.dias) fm.writeString(ARQUIVO, JSON.stringify({ em: relogio().hoje, resumo }));
  } catch { /* sem rede: vale a última cópia */ }
}

// ---- O desenho
function trecho(cx, cy, r, de, ate) {
  const p = new Path(), n = Math.max(2, Math.ceil((ate - de) / 3));
  p.addLines(Array.from({ length: n + 1 }, (_, i) => { const g = ((de + ((ate - de) * i) / n) * Math.PI) / 180; return new Point(cx + Math.cos(g) * r, cy + Math.sin(g) * r); }));
  return p;
}
const angulo = (m) => 180 + (180 * (Math.max(DE, Math.min(ATE, m)) - DE)) / (ATE - DE);
/** O mostrador do dia, das 7h às 22h, com o ponteiro no agora. */
function mostrador(d, w) {
  const r = w / 2 - 8, h = r + 10, cx = w / 2, cy = h - 1, faixa = Math.max(7, r * 0.12), c = new DrawContext();
  c.size = new Size(w, h);
  c.opaque = false;
  c.respectScreenScale = true;
  const traco = (p, g, k) => { c.addPath(p); c.setStrokeColor(k); c.setLineWidth(g); c.strokePath(); };
  const raio = (m, de, ate, g, k) => { const a = (angulo(m) * Math.PI) / 180, p = new Path(); p.move(new Point(cx + Math.cos(a) * de, cy + Math.sin(a) * de)); p.addLine(new Point(cx + Math.cos(a) * ate, cy + Math.sin(a) * ate)); traco(p, g, k); };
  for (const x of [r, r - faixa]) traco(trecho(cx, cy, x, 180, 360), 1, cor(COR.latao, 0.9));
  for (let t = 7; t <= 22; t++) raio(t * 60, r, r - (t % 3 === 1 ? faixa : faixa * 0.4), 1, cor(COR.latao, 0.9));
  for (const i of d.itens) {
    const a = angulo(i.i), b = angulo(i.f);
    if (b - a >= 1) traco(trecho(cx, cy, r - faixa / 2, a + 0.4, b - 0.4), faixa - 3, i === d.atual ? cor(COR.ouro) : cor(COR.hora, i.f <= d.minuto ? 0.35 : i.k === 'fixo' ? 1 : 0.62));
  }
  if (d.minuto >= DE && d.minuto <= ATE) {
    raio(d.minuto, r - faixa - 7, r + 3, 1.6, cor(COR.ouro));
    const g = (angulo(d.minuto) * Math.PI) / 180, x = cx + Math.cos(g) * (r + 3), y = cy + Math.sin(g) * (r + 3), p = new Path();
    p.addLines([new Point(x, y - 4), new Point(x + 3.2, y), new Point(x, y + 4), new Point(x - 3.2, y)]);
    p.closeSubpath();
    c.addPath(p); c.setFillColor(cor(COR.ouro)); c.fillPath();
  }
  return { imagem: c.getImage(), w, h };
}
function escrever(em, texto, fonte, k, linhas = 1, menor = 1) {
  const t = em.addText(texto);
  t.font = fonte; t.textColor = cor(k); t.lineLimit = linhas; t.minimumScaleFactor = menor;
  return t;
}
function centrado(em, w, ...resto) {
  const l = em.addStack();
  l.size = new Size(w, 0);
  l.addSpacer();
  escrever(l, ...resto).centerAlignText();
  l.addSpacer();
}
function arco(em, d, w) {
  const m = mostrador(d, w), caixa = em.addStack();
  caixa.layoutVertically();
  caixa.size = new Size(m.w, m.h);
  caixa.backgroundImage = m.imagem;
  caixa.addSpacer();
  const linha = caixa.addStack();
  linha.addSpacer();
  const miolo = linha.addStack();
  miolo.size = new Size(w * 0.66, 0);
  miolo.addSpacer();
  escrever(miolo, d.titulo, voz(Math.min(23, w * 0.15)), COR.texto, 1, 0.65);
  miolo.addSpacer();
  linha.addSpacer();
  centrado(em, w, d.detalhe, italico(14), COR.palido);
}
function lista(em, d, max) {
  let l = d.itens.filter((i) => i.f > d.minuto);
  const amanha = !l.length && d.amanha.length > 0;
  if (amanha) l = d.amanha;
  escrever(em, amanha ? 'Amanhã' : `Hoje, ${lido(d.hoje)}`, voz(15), COR.texto, 1, 0.8);
  em.addSpacer(5);
  const n = l.length > max ? max - 1 : l.length;
  for (const i of l.slice(0, n)) {
    const x = em.addStack(), este = !amanha && i === d.atual;
    x.spacing = 7;
    const quando = x.addStack();
    quando.size = new Size(38, 0);
    escrever(quando, hora(i.i), sans(13), este ? COR.ouro : COR.mudo);
    quando.addSpacer();
    escrever(x, i.t, este ? forte(13) : sans(13), COR.texto);
    em.addSpacer(5);
  }
  if (!l.length) escrever(em, 'Nada mais marcado.', sans(13), COR.mudo);
  if (l.length > n) escrever(em, `mais ${l.length - n}`, sans(12), COR.mudo);
  const pe = d.velha || d.aviso;
  if (pe) { em.addSpacer(); escrever(em, pe, sans(12), COR.palido, 1, 0.8); }
}
function prazos(w, d, familia) {
  escrever(w, 'Prazos', voz(17), COR.texto);
  w.addSpacer(6);
  for (const p of d.prazos.slice(0, familia === 'large' ? 6 : 2)) {
    const l = w.addStack(), palavra = p.dias <= 0;
    l.centerAlignContent();
    l.spacing = 8;
    const n = l.addStack();
    n.size = new Size(palavra ? 46 : 32, 0);
    escrever(n, palavra ? (p.dias === 0 ? 'hoje' : 'passou') : String(p.dias), palavra ? italico(14) : voz(24), p.dias <= 2 ? COR.ouro : COR.palido, 1, 0.7);
    n.addSpacer();
    escrever(l, p.t, sans(13), COR.texto, 2, 0.9);
    w.addSpacer(6);
  }
  if (!d.prazos.length) escrever(w, 'Nenhum por perto.', sans(13), COR.mudo);
  w.addSpacer();
  if (d.velha || d.aviso) escrever(w, d.velha || (familia === 'small' ? 'Não cabe tudo' : d.aviso), sans(12), COR.palido, 1, 0.8);
}
function montar(d, familia, qual) {
  const w = new ListWidget();
  w.url = URLScheme.forRunningScript();
  w.refreshAfterDate = new Date(Date.now() + ateMudar(d) * 60000);
  if (familia === 'accessoryInline') { escrever(w, d.falta || (d.atual ? `${d.titulo} ${d.detalhe}` : d.depois || 'Livre hoje'), sans(12), COR.texto); return w; }
  if (familia?.startsWith('accessory')) {
    w.addAccessoryWidgetBackground = familia === 'accessoryCircular';
    if (familia === 'accessoryCircular') {
      const p = d.prazos[0], prazo = qual === 'prazos' && p;
      escrever(w, d.falta ? 'Abrir' : prazo ? String(Math.max(0, p.dias)) : d.atual ? hora(d.atual.f) : d.proximo ? hora(d.proximo.i) : 'Livre', forte(prazo ? 22 : 15), COR.texto, 1, 0.6).centerAlignText();
      if (!d.falta) escrever(w, prazo ? 'dias' : d.atual ? 'termina' : d.proximo ? 'começa' : 'hoje', sans(10), COR.texto, 1, 0.7).centerAlignText();
      return w;
    }
    const l = d.falta ? [d.falta, d.faltaDetalhe] : qual === 'prazos' ? d.prazos.slice(0, 3).map((p) => `${relativo(p.d, d.hoje)}: ${p.t}`) : [d.titulo, d.detalhe, d.depois].filter(Boolean);
    (l.length ? l : ['Nenhum prazo']).forEach((t, i) => escrever(w, t, i ? sans(12) : forte(14), COR.texto, 1, 0.8));
    return w;
  }
  w.backgroundColor = cor(COR.noite);
  w.setPadding(14, 16, 14, 16);
  if (d.falta) {
    w.addSpacer();
    escrever(w, d.falta, voz(18), COR.texto, 2, 0.8).centerAlignText();
    w.addSpacer(4);
    escrever(w, d.faltaDetalhe, sans(13), COR.mudo, 3).centerAlignText();
    w.addSpacer();
    return w;
  }
  if (qual === 'prazos') { prazos(w, d, familia); return w; }
  const t = Device.screenSize(), alto = Math.max(t.width, t.height), [lado, largo] = alto >= 896 ? [164, 352] : alto >= 780 ? [152, 326] : alto >= 667 ? [146, 318] : [138, 290];
  if (familia === 'small') {
    w.setPadding(8, 8, 8, 8);
    w.addSpacer();
    arco(w, d, lado - 18);
    const pe = d.velha || d.depois;
    if (pe) { w.addSpacer(5); centrado(w, lado - 24, pe, sans(12), COR.mudo, 1, 0.85); }
    w.addSpacer();
    return w;
  }
  if (familia === 'medium') {
    w.addSpacer();
    const l = w.addStack(), arcoDe = lado - 28;
    l.spacing = 14;
    l.centerAlignContent();
    const a = l.addStack(), b = l.addStack();
    b.size = new Size(largo - 32 - 14 - arcoDe, 0);
    a.layoutVertically();
    b.layoutVertically();
    arco(a, d, arcoDe);
    lista(b, d, d.velha || d.aviso ? 3 : 4);
    w.addSpacer();
    return w;
  }
  const l = w.addStack();
  l.addSpacer();
  const a = l.addStack();
  a.layoutVertically();
  arco(a, d, lado * 1.6);
  l.addSpacer();
  w.addSpacer(12);
  lista(w, d, 5);
  w.addSpacer();
  return w;
}

// ---- Dentro do Scriptable: entrar, ver e sair
async function dizer(titulo, texto) { const a = new Alert(); a.title = titulo; a.message = texto; a.addAction('Certo'); await a.presentAlert(); }
async function entrar() {
  const a = new Alert();
  a.title = 'Ligar ao Planner';
  a.message = 'No computador: Ajustes, Celular, "Copiar código de ligação". Cole aqui e entre com o usuário que você criou no Supabase. A senha não fica guardada.';
  a.addTextField('Código de ligação');
  a.addTextField('E-mail');
  a.addSecureTextField('Senha');
  a.addAction('Entrar');
  a.addCancelAction('Cancelar');
  if ((await a.presentAlert()) !== 0) return false;
  const projeto = projetoDoTexto(a.textFieldValue(0));
  if (!projeto) { await dizer('Código inválido', 'Copie de novo no computador, em Ajustes, Celular.'); return false; }
  try {
    const r = await pedir(projeto, '/auth/v1/token?grant_type=password', { email: a.textFieldValue(1).trim(), password: a.textFieldValue(2) });
    if (r.codigo === 200 && r.json?.refresh_token) { guardar(comEntrada(projeto, r.json)); return true; }
    await dizer('Não deu para entrar', r.codigo === 400 ? 'E-mail e senha não conferem.' : 'O Supabase recusou. Tente de novo daqui a pouco.');
  } catch { await dizer('Sem conexão', 'Confira a internet e tente de novo.'); }
  return false;
}
async function sair() {
  const e = guardada();
  if (Keychain.contains(NOME)) Keychain.remove(NOME);
  if (fm.fileExists(ARQUIVO)) fm.remove(ARQUIVO);
  try { if (e) { const r = new Request(`${e.url}/auth/v1/logout?scope=local`); r.method = 'POST'; r.timeoutInterval = 8; r.headers = { apikey: e.chave, Authorization: `Bearer ${e.acesso}` }; await r.loadString(); } } catch { /* sem rede: a entrada já saiu daqui */ }
}
const diaDeAgora = () => { const c = copia(), r = relogio(); return diaDe(c?.resumo, !!guardada(), c?.em, r.hoje, r.minuto); };

const qual = /prazo/i.test(args.widgetParameter ?? '') ? 'prazos' : 'agora';
if (config.runsInWidget || config.runsInAccessoryWidget) {
  await atualizar();
  Script.setWidget(montar(diaDeAgora(), config.widgetFamily ?? 'small', qual));
} else if (guardada() || (await entrar())) {
  await atualizar();
  const d = diaDeAgora(), a = new Alert();
  a.title = 'Planner 2027';
  a.message = [d.falta ? `${d.falta}. ${d.faltaDetalhe}` : `${d.titulo} ${d.detalhe}`, d.depois && `Depois: ${d.depois}`, d.aviso].filter(Boolean).join('\n');
  a.addAction('Ver o dia');
  a.addAction('Ver os prazos');
  a.addDestructiveAction('Sair deste iPhone');
  a.addCancelAction('Fechar');
  const n = await a.presentSheet();
  if (n === 0) await montar(d, 'large', 'agora').presentLarge();
  if (n === 1) await montar(d, 'large', 'prazos').presentLarge();
  if (n === 2) await sair();
}
Script.complete();

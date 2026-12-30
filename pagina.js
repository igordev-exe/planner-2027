// Destaca o botão do aparelho de quem abriu a página, e copia os textos do passo a passo.
const u = navigator.userAgent, toque = navigator.maxTouchPoints > 1;
const sistema = /Android/.test(u) ? 'android' : /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && toque) ? 'iphone' : /Macintosh/.test(u) ? 'mac' : 'windows';
const botao = document.querySelector(`[data-sistema=${sistema}]`);
(botao.href ? botao : document.querySelector('[data-sistema=windows]')).classList.add('seu');

const aviso = document.getElementById('aviso');
for (const b of document.querySelectorAll('[data-copiar]')) {
  const nome = b.textContent;
  b.addEventListener('click', async () => {
    const alvo = document.querySelector(b.dataset.copiar);
    let texto = 'Copiado';
    try { await navigator.clipboard.writeText(alvo.textContent.trim()); }
    catch { alvo.closest('details')?.setAttribute('open', ''); getSelection().selectAllChildren(alvo); texto = 'Selecionado: use Ctrl+C'; }
    b.textContent = aviso.textContent = texto;
    setTimeout(() => { b.textContent = nome; }, 2200);
  });
}

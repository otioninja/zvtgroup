# ZVT Group · site institucional

Site estático (HTML, CSS e JavaScript puro), pronto para GitHub Pages, Netlify ou qualquer hospedagem.

## Publicar no GitHub Pages
1. No repositório, abra **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e salve.
3. Em 1 a 2 minutos o site fica em `https://otioninja.github.io/zvtgroup/`.
4. Para usar um domínio próprio (ex.: zvtgroup.com.br), informe-o em **Custom domain** e aponte o DNS conforme as instruções do GitHub.

## Estrutura
- `index.html`: o site inteiro (conteúdo, estilos, catálogo dos 53 modelos e scripts).
- `intro.js`: abertura 3D (logo caindo e rachando o chão), com three.js.
- `img/cut/`: fotos recortadas dos produtos.
- `img/name/`: artes originais dos nomes dos modelos.

## Métricas
No início do `index.html`, preencha os IDs em `window.ZVT_ANALYTICS` para ativar:
- `ga4`: Google Analytics 4 (ex.: `G-XXXXXXXXXX`)
- `clarity`: Microsoft Clarity (mapa de calor e gravações)
- `pixel`: Meta Pixel (anúncios do Instagram e Facebook)

Eventos já registrados: profundidade de rolagem (25/50/75/90/100%), chegada ao rodapé, seções vistas, tempo no site, fichas abertas, comparação, zoom de fotos, cliques no WhatsApp e envio do formulário. Links com `utm_source`, `utm_campaign` e `utm_content` levam a origem do criativo junto para a mensagem do WhatsApp.

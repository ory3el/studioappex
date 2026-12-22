# SmartTable Mini (demonstração)
`npm install && npm run qr && npm start` e abra /hz4w02m (Mesa 08) ou /admin.html.

## Testar no celular
`localhost` no celular aponta para o próprio celular, e a câmera exige HTTPS. Publique a pasta `public/` na raiz de um domínio (ex.: Cloudflare Pages, sem 404.html) e gere de novo:
`BASE_URL=https://seu-dominio npm run qr` (e publique outra vez).

## Simular expiração
No DevTools, edite o cookie `st_hz4w02m` subtraindo 1800000 e recarregue.

## Limitações (sem backend)
- Apagar cookies, usar aba anônima ou outro navegador cria sessão nova.
- Uma foto do QR também é aceita: QR estático não prova presença física.
- Relógio e código do cliente podem ser alterados.
Produção: sessão e expiração validadas no servidor em cada ação, e QR rotativo ou liberação da mesa pela equipe.

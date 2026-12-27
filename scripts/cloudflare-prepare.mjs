// Roda depois do build, só para a Cloudflare Pages (npm run build:cloudflare).
// Remove dist/404.html (a cópia gerada; public/404.html continua no repositório).
// Motivo: com um 404.html na raiz, a Cloudflare deixa de tratar o site como app
// de página única e devolve 404 em /admin/... ao dar Ctrl+F5. Sem ele, qualquer
// endereço abre o index.html e o React cuida da rota (o app tem NotFoundPage).
import { rmSync } from 'node:fs';

rmSync(new URL('../dist/404.html', import.meta.url), { force: true });
console.log('cloudflare-prepare: dist/404.html removido (modo app de página única)');

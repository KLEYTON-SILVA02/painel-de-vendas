-- Histórico de reclassificações (aba "Reclassificados" em Produtos).
--
-- Até aqui o sistema guardava só a categoria ATUAL de cada produto: corrigir um
-- produto sobrescrevia a categoria antiga e não sobrava registro de "estava em X,
-- foi para Y". Esta tabela guarda cada mudança de categoria feita pelo ADM
-- (useReclassifyProdutos grava aqui só quando a categoria realmente muda).
--
-- Serve para (1) o ADM rever os erros que já corrigiu e (2) o sistema usar esses
-- produtos como exemplos de peso maior ao procurar parecidos que ainda estão na
-- categoria errada (similarProducts.ts) — sempre como SUGESTÃO, nunca aplicada
-- sozinha.
--
-- Só registro: não é lida pelo motor de classificação nem altera vendas/catálogo.
create table public.catalog_reclassifications (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  nome text not null,
  nome_normalizado text not null,
  codigo text,
  -- Onde o sistema tinha o produto antes (null = não deu para saber).
  categoria_de text check (categoria_de in ('DERM', 'GEN', 'MP', 'MER')),
  categoria_para text not null check (categoria_para in ('DERM', 'GEN', 'MP', 'MER')),
  -- 'manual' (Auditoria/Conferência/Produtos) ou 'substancia' (varredura de Substâncias).
  origem text not null default 'manual',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index catalog_reclassifications_store_created_idx on public.catalog_reclassifications (store_id, created_at desc);
create index catalog_reclassifications_store_nome_idx on public.catalog_reclassifications (store_id, nome_normalizado);

alter table public.catalog_reclassifications enable row level security;

create policy catalog_reclassifications_select_admin on public.catalog_reclassifications for select
  using ((select public.is_admin()) and store_id = (select public.current_store_id()));
create policy catalog_reclassifications_insert_admin on public.catalog_reclassifications for insert
  with check ((select public.is_admin()) and store_id = (select public.current_store_id()));
create policy catalog_reclassifications_delete_admin on public.catalog_reclassifications for delete
  using ((select public.is_admin()) and store_id = (select public.current_store_id()));

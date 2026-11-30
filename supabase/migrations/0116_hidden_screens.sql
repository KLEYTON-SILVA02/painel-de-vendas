-- Ocultar telas pouco usadas (Configurações > "Ocultar telas"). Mesmo espírito de
-- hidden_categories (0089): a loja escolhe quais telas do ADM não quer ver. Vale
-- para a loja toda. Ocultar nunca apaga dado nenhum — só tira o atalho do menu e
-- dos cards do ADM e faz o endereço da tela voltar para o Início (assim a tela, e
-- os dados que ela carregaria, nem chegam a abrir).
-- Sem CHECK de propósito: as chaves válidas ficam em src/lib/business/hiddenScreens.ts
-- (chave desconhecida é ignorada pelo código), então telas novas não exigem migração.
alter table public.store_settings
  add column hidden_screens text[] not null default '{}';

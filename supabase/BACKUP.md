> **ATENÇÃO (2026-12-29): a cópia automática noturna está DESLIGADA** (job `backup-diario` inativo, cópias esvaziadas para liberar disco). O texto abaixo descreve o desenho antigo e só vale se o job for reativado de propósito. Hoje a cópia é o botão ADM > Backup > Exportar.

# Cópia de segurança do banco — como funciona e como restaurar

Segunda camada de proteção, **sem custo extra** (a primeira é o backup diário do
Supabase Pro, 7 dias — conferir em Database → Backups). Serve para o cenário de um
DROP/DELETE acidental, migração mal feita ou script descontrolado.

## O que existe (migration `0117_backup_automatico.sql`)
- **Toda noite às 02:30 UTC (23:30 Brasília)** `public.executar_backup_diario()` copia todas
  as tabelas de `public`, `pvapp` e `rele` (menos notifications, rate_limit_hits,
  client_error_reports, sales_import_locks, push_tokens) para `backup_diario.<tabela>_d1…_d7`
  (d1 = segunda … d7 = domingo; cada dia sobrescreve a mesma posição da semana anterior).
  Roda **antes** das rotinas que apagam dado (03:00 e 06:00 UTC).
- **Último dia do mês**: cópia em `backup_mensal.<tabela>_AAAAMM` (guarda os 3 últimos meses).
- **Antes de uma migração perigosa**: `select public.backup_manual('antes_x', array['sales','catalog']);`
  → `backup_manual.<tabela>__antes_x` (some sozinha depois de 45 dias).
- `backup_diario.registro` lista cada cópia (tabela, linhas, erro, quando). Erro em uma tabela
  não derruba as outras; a cópia antiga daquela tabela é mantida.
- Esses esquemas **não são acessíveis pela API** (nem anon nem logado). Só quem tem acesso direto ao
  banco (SQL Editor do Supabase / service role) lê as cópias.
- Não inclui `auth` (logins) nem o Storage (fotos): ficam só no backup diário do Supabase.

## Como restaurar (SQL Editor do Supabase)
1. Descubra a cópia: `select * from backup_diario.registro where tabela = 'sales' order by gravado_em desc;`
2. **Confira antes** (nunca restaure às cegas): compare contagens e amostra com a tabela atual.
3. Restaurar linhas que sumiram (sem tocar no resto):
   ```sql
   insert into public.catalog
   select * from backup_diario.catalog_d3
   where id not in (select id from public.catalog);
   ```
4. Desfazer uma alteração de valor (ex.: categoria de vendas):
   ```sql
   update public.sales s set grupo = b.grupo
   from backup_diario.sales_d3 b where b.id = s.id and s.grupo is distinct from b.grupo;
   ```
5. Se a **tabela inteira** foi apagada, recrie a estrutura a partir das migrations do repositório e
   depois `insert into public.<tabela> select * from backup_diario.<tabela>_dN;`.
6. Para um desastre grande, use o backup diário do Supabase (Database → Backups → Restore).

## Cópia fora do Supabase (recomendado de vez em quando)
Em **ADM → Backup → Exportar backup** (arquivo JSON da loja) ou `supabase db dump` no seu computador.

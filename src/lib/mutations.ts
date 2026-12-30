import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { addDaysISO, type BillingCycleType, BILLING_CYCLE_DAYS } from './business/billingCycle';
import type { CategoryKey, GoalCategoryKey } from './business/classification';
import { todayISO } from './dateRange';
import { chunk, runLimited, withRetry } from './business/batch';
import { normalize } from './business/normalize';
import { normalizeMatricula } from './business/parsing';
import { updateOwnCollaboratorPhoto, updateOwnCollaboratorUsername } from './collaborators';
import { uploadCategoryIcon } from './storage';
import { supabase } from './supabase';
import type { TablesInsert, TablesUpdate } from '../types/database';

type SimpleTable = 'catalog' | 'products' | 'brand_keywords' | 'exclusive_brands' | 'generic_substances';

/** Generic "insert a row scoped to the current store" mutation, for the
 * several admin lists (catalog, products, brand keywords, exclusive brands)
 * that are otherwise identical CRUD shapes. */
export function useInsertRow<T extends SimpleTable>(table: T, storeId: string | undefined, invalidateKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<TablesInsert<T>, 'store_id'>) => {
      if (!storeId) throw new Error('store not loaded');
      // Supabase's typed .from() can't narrow its Insert/Update row shape on a
      // generic table-name union, so the query builder itself is untyped here;
      // the generic constraints on `input`/`patch` at each call site are what
      // actually keep this type-safe end-to-end.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.from(table) as any).insert({ ...input, store_id: storeId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidateKey] }),
  });
}

/** Bulk import of general products (Dermo/Genérico/Marcas Exclusivas) from
 * a spreadsheet, into the same Tier-2 `products` table the manual
 * "Adicionar produto" form writes to. No upsert — matches that form's own
 * behavior of not deduping by name. */
export function useBulkInsertProducts(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { categoria: CategoryKey; nome: string; palavras: string[] }[]) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('products').insert(rows.map((r) => ({ ...r, store_id: storeId })));
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

/** Bulk import of Genéricos substance names (one column, "nome"), from
 * either the paste-a-list box or the spreadsheet import — both feed this
 * same mutation since it's the identical single-column insert either way. */
export function useBulkInsertGenericSubstances(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (nomes: string[]) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('generic_substances').insert(nomes.map((nome) => ({ nome, store_id: storeId })));
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['generic_substances'] }),
  });
}

export function useDeleteRow<T extends SimpleTable>(table: T, invalidateKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // A DELETE that a row-level security policy filters out (e.g. a
      // store_id/role mismatch) matches 0 rows and comes back as success
      // with no error — .select() is what makes that visible, so a filtered
      // delete throws instead of silently leaving the row in place.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from(table) as any).delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error('Nenhum registro foi excluído (permissão negada ou já removido).');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidateKey] }),
  });
}

export function useUpdateRow<T extends SimpleTable>(table: T, invalidateKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<T> }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.from(table) as any).update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidateKey] }),
  });
}

/** Upsert (not plain update) so this also works for categories that don't
 * have a `goals` row yet — LEVMEL/CHIP are never seeded at store bootstrap,
 * only DERM/GEN/MP/MER are, so the first edit needs to insert. Existing
 * categories behave exactly as before (the upsert just updates their row). */
export function useUpdateGoal(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoria, patch }: { categoria: GoalCategoryKey; patch: TablesUpdate<'goals'> }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('goals')
        .upsert({ ...patch, categoria, store_id: storeId }, { onConflict: 'store_id,categoria' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

/** Upsert, same reasoning as useUpdateGoal — no commission_rates row exists
 * until the admin first sets one, since the table isn't seeded at bootstrap. */
export function useUpdateCommissionRate(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      categoria,
      slot,
      patch,
    }: {
      categoria: 'MER' | 'DERM' | 'GEN' | 'MP';
      slot: number;
      patch: TablesUpdate<'commission_rates'>;
    }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('commission_rates')
        .upsert({ ...patch, categoria, slot, store_id: storeId }, { onConflict: 'store_id,categoria,slot' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['commission_rates'] }),
  });
}

export function useSetFunctionIcon(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ functionKey, iconUrl }: { functionKey: string; iconUrl: string | null }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('function_icons')
        .upsert({ function_key: functionKey, icon_url: iconUrl, store_id: storeId }, { onConflict: 'store_id,function_key' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['function_icons'] }),
  });
}

export function useSetCategoryLabel(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryKey, label }: { categoryKey: string; label: string }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('category_labels')
        .upsert({ category_key: categoryKey, label, store_id: storeId }, { onConflict: 'store_id,category_key' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['category_labels'] }),
  });
}

export function useSetImportFieldOverride(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ field, terms }: { field: string; terms: string[] }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('import_field_overrides')
        .upsert({ field, terms, store_id: storeId }, { onConflict: 'store_id,field' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['import_field_overrides'] }),
  });
}

/** Creates or updates a Galeria de Conquistas card template. Passing `id`
 * updates that row (used by the manual card editor's "salvar" on an
 * existing template); omitting it inserts a new one. */
export function useSaveConquistaCardTemplate(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      backgroundUrl: string;
      logoUrl: string | null;
      logoScale: number | null;
      mostrarLogo: boolean;
      foto: TablesInsert<'conquista_card_templates'>['foto'];
      logo: TablesInsert<'conquista_card_templates'>['logo'];
      textLayers: TablesInsert<'conquista_card_templates'>['text_layers'];
    }) => {
      if (!storeId) throw new Error('store not loaded');
      const { id, backgroundUrl, logoUrl, logoScale, mostrarLogo, textLayers, ...rest } = input;
      const patch = {
        ...rest,
        background_url: backgroundUrl,
        logo_url: logoUrl,
        logo_scale: logoScale,
        mostrar_logo: mostrarLogo,
        text_layers: textLayers,
      };
      if (id) {
        const { error } = await supabase.from('conquista_card_templates').update(patch).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('conquista_card_templates').insert({ ...patch, store_id: storeId });
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conquista_card_templates'] }),
  });
}

export function useDeleteConquistaCardTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('conquista_card_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conquista_card_templates'] }),
  });
}

/** Marks one template as the default (used by the live achievement cards),
 * clearing the flag on every other template for the store first — RLS
 * scopes both updates to the caller's own store, so this can't touch
 * another store's rows. */
export function useSetDefaultConquistaCardTemplate(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!storeId) throw new Error('store not loaded');
      const { error: clearError } = await supabase
        .from('conquista_card_templates')
        .update({ is_default: false })
        .eq('store_id', storeId);
      if (clearError) throw clearError;
      const { error } = await supabase.from('conquista_card_templates').update({ is_default: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conquista_card_templates'] }),
  });
}

export function useIndividualGoals(categoria: CategoryKey) {
  return useQuery({
    queryKey: ['individual_goals', categoria],
    queryFn: async () => {
      const { data, error } = await supabase.from('individual_goals').select('*').eq('categoria', categoria);
      if (error) throw error;
      return data;
    },
  });
}

export function useUpsertIndividualGoal(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      categoria,
      collaboratorId,
      patch,
    }: {
      categoria: CategoryKey;
      collaboratorId: string;
      patch: Partial<{ valor_meta: number; valor_super: number; participa: boolean }>;
    }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('individual_goals')
        .upsert(
          { store_id: storeId, categoria, collaborator_id: collaboratorId, ...patch },
          { onConflict: 'store_id,categoria,collaborator_id' },
        );
      if (error) throw error;
    },
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ['individual_goals', vars.categoria] }),
  });
}

export function useCreateDynamic(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<TablesInsert<'dynamics'>, 'store_id'>) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('dynamics').insert({ ...input, store_id: storeId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dynamics'] }),
  });
}

export function useCreateCollaborator(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      matricula: string;
      nome: string;
      apelido: string;
      setor: string;
      celular?: string | null;
      categoriasVisitante?: string[];
    }) => {
      if (!storeId) throw new Error('store not loaded');
      const { categoriasVisitante, ...rest } = input;
      const { error } = await supabase.from('collaborators').insert({
        store_id: storeId,
        ...rest,
        matricula: normalizeMatricula(input.matricula),
        ...(categoriasVisitante && { categorias_visitante: categoriasVisitante }),
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

/** Bulk import from a spreadsheet: upserts on (store_id, matricula) so a
 * re-imported roster updates existing collaborators (nome/apelido/setor)
 * instead of failing outright on the first duplicate matrícula.
 * normalizeMatricula() strips a source sheet's zero-padding so this
 * always upserts onto the same row a sales import would key off of. */
export function useBulkUpsertCollaborators(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { matricula: string; nome: string; apelido: string; setor: string; celular?: string | null }[]) => {
      if (!storeId) throw new Error('store not loaded');
      // Duas linhas da planilha podem virar a mesma matrícula depois do
      // normalizeMatricula() (zeros à esquerda removidos) — sem isso o
      // upsert manda duas linhas com o mesmo (store_id, matricula) no mesmo
      // comando e o Postgres rejeita com "ON CONFLICT DO UPDATE command
      // cannot affect row a second time". Mantém a última ocorrência.
      const byMatricula = new Map<string, (typeof rows)[number] & { matricula: string; store_id: string }>();
      for (const r of rows) {
        const matricula = normalizeMatricula(r.matricula);
        byMatricula.set(matricula, { ...r, matricula, store_id: storeId });
      }
      const { error } = await supabase
        .from('collaborators')
        .upsert(Array.from(byMatricula.values()), { onConflict: 'store_id,matricula' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

export function useUpdateCollaborator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<'collaborators'> }) => {
      const normalized = patch.matricula != null ? { ...patch, matricula: normalizeMatricula(patch.matricula) } : patch;
      const { error } = await supabase.from('collaborators').update(normalized).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

export function useDeleteCollaborators() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from('collaborators').delete().in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

/** Collaborator-side: fires a "solicitar nova senha" request the ADM sees
 * in the mobile admin shell's password-request badge (see
 * usePendingPasswordRequests). */
export function useRequestNewPassword(storeId: string | undefined, collaboratorId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!storeId || !collaboratorId) throw new Error('colaborador não carregado');
      const { error } = await supabase.from('password_requests').insert({ store_id: storeId, collaborator_id: collaboratorId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['password_requests'] }),
  });
}

/** ADM-side: marks a password_requests row atendido — called right when the
 * ADM opens ColaboradoresPage to generate the new senha for that
 * colaborador (see the password-request badge dropdown). */
export function useResolvePasswordRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('password_requests')
        .update({ status: 'atendido', resolved_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['password_requests'] }),
  });
}

/** Collaborator self-service: updates only their own avatar/Conquistas
 * photo — see update_own_collaborator_photo (migration 0047). */
export function useUpdateOwnCollaboratorPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { fotoUrl?: string | null; fotoConquistaUrl?: string | null }) => {
      await updateOwnCollaboratorPhoto(input.fotoUrl ?? null, input.fotoConquistaUrl ?? null);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

/** Collaborator self-service: renames only their own login handle
 * (username) — see update_own_collaborator_username (migration 0065). The
 * RPC itself rejects a bad format or a name already taken, surfacing here
 * as `error` for the UI to display. */
export function useUpdateOwnCollaboratorUsername() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      await updateOwnCollaboratorUsername(username);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collaborators'] }),
  });
}

/** ADM self-service: renames only the caller's own login handle (username)
 * — see update_own_admin_username (migration 0066). Mirrors
 * useUpdateOwnCollaboratorUsername; the RPC rejects a bad format or a name
 * already taken, surfacing here as `error`. Unlike a collaborator's
 * username (read from the `collaborators` query), an admin's lives on
 * `profiles` (held in AuthContext, not react-query) — the caller is
 * responsible for refreshing that (see AuthContext's refreshProfile) after
 * a successful change. */
export function useUpdateOwnAdminUsername() {
  return useMutation({
    mutationFn: async (username: string) => {
      const { error } = await supabase.rpc('update_own_admin_username', { new_username: username });
      if (error) throw error;
    },
  });
}

/** Upserts the native FCM token a device registered for push (see
 * useNativePushRegistration) — `token` is unique across the whole table, so
 * re-registering the same device (app reinstall, token rotation) just
 * updates which collaborator it now belongs to instead of erroring. */
export function useRegisterPushToken() {
  return useMutation({
    mutationFn: async ({ collaboratorId, token, platform }: { collaboratorId: string; token: string; platform: 'android' | 'ios' | 'web' }) => {
      const { error } = await supabase
        .from('push_tokens')
        .upsert({ collaborator_id: collaboratorId, token, platform, updated_at: new Date().toISOString() }, { onConflict: 'token' });
      if (error) throw error;
    },
  });
}

export function useCreateNotificationSchedule(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { hora: string; dias: string[] }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('notification_schedules').insert({ store_id: storeId, hora: input.hora, dias: input.dias });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification_schedules'] }),
  });
}

export function useUpdateNotificationSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<'notification_schedules'> }) => {
      const { error } = await supabase.from('notification_schedules').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification_schedules'] }),
  });
}

export function useDeleteNotificationSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notification_schedules').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification_schedules'] }),
  });
}

export function useUpdateStore(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: TablesUpdate<'stores'>) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('stores').update(patch).eq('id', storeId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['store'] }),
  });
}

export function useUpdateStoreSettings(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: TablesUpdate<'store_settings'>) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('store_settings').update(patch).eq('store_id', storeId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['store_settings'] }),
  });
}

function invalidateSpecialLists(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['special_lists'] });
  qc.invalidateQueries({ queryKey: ['special_lists_rows'] });
}

export function useAddSpecialListProduct(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ tipo, nome }: { tipo: 'levmel' | 'chip'; nome: string }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('special_lists').insert({ store_id: storeId, tipo, nome, palavras: [nome] });
      if (error) throw error;
    },
    onSuccess: () => invalidateSpecialLists(qc),
  });
}

export function useDeleteSpecialListProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('special_lists').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateSpecialLists(qc),
  });
}

/** Bulk import of a category's products from a spreadsheet — same shape as
 * useAddBioProduct's single insert, just batched. No upsert: like the
 * manual "Adicionar" flow, re-importing the same name creates another row
 * rather than silently merging (bio_groups has no unique constraint to
 * upsert against, and duplicate keyword rows are harmless for matching). */
export function useBulkInsertBioProducts(storeId: string | undefined, categoryTypeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { grupo: string; nome: string; palavras: string[] }[]) => {
      if (!storeId || !categoryTypeId) throw new Error('store/category not loaded');
      const { error } = await supabase
        .from('bio_groups')
        .insert(rows.map((r) => ({ ...r, store_id: storeId, category_type_id: categoryTypeId })));
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bio_groups'] }),
  });
}

export function useAddBioProduct(storeId: string | undefined, categoryTypeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ grupo, nome }: { grupo: string; nome: string }) => {
      if (!storeId || !categoryTypeId) throw new Error('store/category not loaded');
      const { error } = await supabase
        .from('bio_groups')
        .insert({ store_id: storeId, category_type_id: categoryTypeId, grupo, nome, palavras: [nome] });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bio_groups'] }),
  });
}

export function useDeleteBioProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('bio_groups').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bio_groups'] }),
  });
}

export function useUpdateBioWeights(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (weights: Record<string, number>) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase.from('store_settings').update({ bio_weights: weights }).eq('store_id', storeId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['store_settings'] }),
  });
}

/** Upsert, same reasoning as useUpdateGoal/useUpdateCommissionRate — no row
 * exists per group until the admin first sets one (including the very act
 * of creating a group in the generic Grupos UI, which is just this upsert
 * with zeroed meta1-3). Scoped to (store_id, category_type_id, grupo) so
 * two different categories can each have their own "grupo 1" without
 * colliding. */
export function useUpdateBioGroupGoal(storeId: string | undefined, categoryTypeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ grupo, patch }: { grupo: string; patch: TablesUpdate<'bio_group_goals'> }) => {
      if (!storeId || !categoryTypeId) throw new Error('store/category not loaded');
      const { error } = await supabase
        .from('bio_group_goals')
        .upsert(
          { ...patch, grupo, store_id: storeId, category_type_id: categoryTypeId },
          { onConflict: 'store_id,category_type_id,grupo' },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bio_group_goals'] }),
  });
}

/** Slugs a category name into a `chave` — lowercase, accent-stripped,
 * non-alphanumeric runs collapsed to `_` — then appends a short
 * time-based suffix so two categories with the same/similar name (or an
 * empty one) never collide on the `unique(store_id, chave)` constraint. */
function slugifyCategoryChave(nome: string): string {
  const base = normalize(nome).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'categoria';
  return `${base}_${Date.now().toString(36).slice(-4)}`;
}

/** Creates a new partnership category (Gerenciar Categorias, ADM) — the
 * generic system Biosintética itself now runs on (see category_types).
 * Uploads the icon (if provided) after the row exists, since the storage
 * path is keyed by the new row's id, then patches icone_url onto it. */
export function useCreateCategoryType(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ nome, setoresElegiveis, iconFile }: { nome: string; setoresElegiveis: string[]; iconFile: File | null }) => {
      if (!storeId) throw new Error('store not loaded');
      const chave = slugifyCategoryChave(nome);
      const { data, error } = await supabase
        .from('category_types')
        .insert({ store_id: storeId, chave, nome, setores_elegiveis: setoresElegiveis, sistema: false })
        .select()
        .single();
      if (error) throw error;
      if (iconFile) {
        const url = await uploadCategoryIcon(storeId, data.id, iconFile);
        const { error: updateError } = await supabase.from('category_types').update({ icone_url: url }).eq('id', data.id);
        if (updateError) throw updateError;
      }
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['category_types'] }),
  });
}

/** Deletes a partnership category (Gerenciar Categorias). `on delete
 * cascade` on bio_groups.category_type_id / bio_group_goals.category_type_id
 * (migration 0025) takes its groups/products/goals down with it — nothing
 * orphaned. The RLS delete policy already blocks this for non-admins; the
 * screen itself also hides the delete button for `sistema` rows
 * (Biosintética), which aren't meant to be removable. */
export function useDeleteCategoryType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('category_types').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['category_types'] });
      qc.invalidateQueries({ queryKey: ['bio_groups'] });
      qc.invalidateQueries({ queryKey: ['bio_group_goals'] });
    },
  });
}

/** Sets (or clears) a generic category's Conquistas/Champion-star tier
 * ladder — the opt-in that lets an ADM-created category (Gerenciar
 * Categorias) participate in the same achievements system the 5 fixed
 * categories use. `tiers: null` opts the category back out. Never used for
 * Biosintética (sistema = true): it's an isolated category with its own
 * meta1/2/3 system, kept out of Conquistas entirely. */
export function useUpdateConquistaTiers() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, tiers }: { id: string; tiers: number[] | null }) => {
      const { error } = await supabase.from('category_types').update({ conquista_tiers: tiers }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['category_types'] }),
  });
}

/** Toggle mostrar/ocultar do menu lateral (category_types.ativo) — hoje só
 * usado pelo DSM (0088_dsm_category_type.sql), o primeiro category_types
 * `sistema` a expor esse controle ao ADM; Biosintética/categorias
 * ADM-criadas continuam sem essa opção por ora (ver Sidebar.tsx). */
export function useUpdateCategoryTypeAtivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from('category_types').update({ ativo }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['category_types'] }),
  });
}

export function useDeleteDynamic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('dynamics').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dynamics'] }),
  });
}

export function useUpdateDynamic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<'dynamics'> }) => {
      const { error } = await supabase.from('dynamics').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dynamics'] }),
  });
}

/** Tables the "Excluir dados" danger zone (ADM > Configurações) can wipe. */
export type BulkDeletableTable = 'sales' | 'products' | 'collaborators' | 'goals' | 'dynamics';

const DELETE_FETCH_PAGE_SIZE = 1000;

/** Deletes every row in `table` for the caller's store, optionally scoped
 * to a date range (only `sales` uses this, via `data_iso`). RLS's
 * admin+store-scoped delete policies enforce the scoping server-side, same
 * as every other delete mutation in this file — no manual store_id filter
 * needed. Fetches ids first (Supabase requires a real predicate on delete;
 * this also gives an exact affected-row count for the confirm prompt) and
 * deletes in chunks to keep each request's IN-list a sane size.
 *
 * The id fetch is paginated with `.range()` for the same reason useSales()
 * is: PostgREST caps any single request at 1000 rows by default. Without
 * pagination here, deleting e.g. a month of sales in a store with 1000+
 * matching rows silently removed only the first page and left the rest in
 * place — the exact bug this project already hit once for reading sales
 * (see useSales' own comment), now on the delete path. */
export function useBulkDeleteTable(table: BulkDeletableTable, invalidateKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (range: { dateColumn?: string; from?: string; to?: string } = {}) => {
      const ids: string[] = [];
      let from = 0;
      for (;;) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let query = (supabase.from(table) as any).select('id').order('id', { ascending: true }).range(from, from + DELETE_FETCH_PAGE_SIZE - 1);
        if (range.dateColumn && range.from) query = query.gte(range.dateColumn, range.from);
        if (range.dateColumn && range.to) query = query.lte(range.dateColumn, range.to);
        const { data, error } = await query;
        if (error) throw error;
        ids.push(...(data ?? []).map((r: { id: string }) => r.id));
        if (!data || data.length < DELETE_FETCH_PAGE_SIZE) break;
        from += DELETE_FETCH_PAGE_SIZE;
      }
      for (let i = 0; i < ids.length; i += 500) {
        const chunk = ids.slice(i, i + 500);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error: delErr } = await (supabase.from(table) as any).delete().in('id', chunk);
        if (delErr) throw delErr;
      }
      return ids.length;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [invalidateKey] }),
  });
}

/** Bulk-reclassifies one or more products, store-wide. Two halves, both
 * needed: an upsert into `catalog` per name (so future imports also get it
 * right — this alone is what AuditoriaPage's original per-product
 * reclassify did), and a retroactive `grupo` update on every already-
 * imported sale for those products, which the catalog-only approach never
 * touched — sales.grupo is written once at import time and never
 * recomputed, so an existing sale kept its old category forever even after
 * the product was reclassified. Product names are matched via normalize()
 * (case/accent/whitespace-insensitive), the same rule the classifier's own
 * exact-name tier uses. Takes the caller's already-loaded catalog/sales
 * (both fully in memory via useCatalog()/useSales(), no extra fetch) to
 * resolve which rows change, and chunks the sales update same as every
 * other bulk mutation in this file. */
export interface ReclassifyVars {
  produtos: string[];
  categoria: CategoryKey;
  catalog: { id: string; nome: string; codigo?: string | null; categoria?: string | null }[];
  sales: { id: string; produto: string; dataISO?: string | null; codigo?: string | null; grupo?: string | null }[];
  /** Optional — when set, the retroactive `sales.grupo` update only
   * touches sales within this window instead of the product's entire
   * history (the `catalog` upsert above still always applies store-
   * wide, so future imports keep classifying correctly regardless). */
  dateRange?: { from?: string; to?: string };
  /** Tags a newly-inserted catalog row's origin — 'manual' (default,
   * every existing caller) for a human-picked reclassification,
   * 'substancia' for the Genéricos "Substâncias" scan (ProdutosPage),
   * so its isolated tab can list those rows separately. Only applies to
   * the insert branch below — a product that already has a catalog row
   * keeps that row's original origem untouched, so a manually-curated
   * entry is never silently relabeled by a later substance match. */
  origem?: 'manual' | 'substancia';
  /** Avisa o andamento (passos feitos / total) — a Auditoria mostra "Aplicando… 3 de 9". */
  onProgress?: (feitos: number, total: number) => void;
}

/** Miolo da reclassificação em massa (separado do hook para poder ser testado sem React). */
export async function reclassifyProdutosRun(qc: QueryClient, storeId: string | undefined, vars: ReclassifyVars): Promise<number> {
  const { produtos, categoria, catalog, sales, dateRange, origem = 'manual', onProgress } = vars;
  if (!storeId) throw new Error('store not loaded');

  // Cada produto uma vez só (por nome normalizado). Nome em branco não casa com
  // nada e antes virava uma linha vazia no catálogo — agora é ignorado.
  const nomes: string[] = [];
  const vistos = new Set<string>();
  for (const nome of produtos) {
    const n = normalize(nome);
    if (!n || vistos.has(n)) continue;
    vistos.add(n);
    nomes.push(nome);
  }
  if (nomes.length === 0) return 0;

  // Catálogo FRESCO antes de decidir "já existe / é novo". A tela passa o catálogo que
  // tinha na memória; se uma gravação anterior ainda não tinha atualizado a tela (ou o
  // botão foi clicado de novo), esse catálogo estava velho e o mesmo produto era
  // inserido outra vez — foi assim que o catálogo da loja ganhou até 16 cópias do mesmo
  // produto. Se a releitura falhar, segue com o que a tela tinha.
  await qc.refetchQueries({ queryKey: ['catalog'], exact: true });
  const freshCatalog = qc.getQueryData<typeof catalog>(['catalog']) ?? catalog;
  const catalogByNorm = new Map<string, typeof catalog>();
  for (const row of freshCatalog) {
    const key = normalize(row.nome);
    const bucket = catalogByNorm.get(key);
    if (bucket) bucket.push(row);
    else catalogByNorm.set(key, [row]);
  }

  // Biblioteca compartilhada por modelo_catalogo (PLANO B/MONITORAMENTO DE LOJAS).
  const { data: storeRow } = await supabase.from('stores').select('modelo_catalogo').eq('id', storeId).single();
  const modeloCatalogo = storeRow?.modelo_catalogo ?? null;

  // Índice das vendas por nome normalizado, montado UMA vez (antes, cada produto
  // percorria o histórico inteiro normalizando cada venda).
  const salesByNorm = new Map<string, typeof sales>();
  for (const s of sales) {
    const key = normalize(s.produto);
    const bucket = salesByNorm.get(key);
    if (bucket) bucket.push(s);
    else salesByNorm.set(key, [s]);
  }

  const historico: {
    store_id: string;
    nome: string;
    nome_normalizado: string;
    codigo: string | null;
    categoria_de: string | null;
    categoria_para: CategoryKey;
    origem: 'manual' | 'substancia';
  }[] = [];
  const idsSoCategoria: string[] = []; // linhas que só precisam trocar a categoria
  const patchesComCodigo: { id: string; codigo: string }[] = []; // trocam a categoria e ganham o código
  const novasLinhas: { store_id: string; nome: string; codigo: string | null; categoria: CategoryKey; origem: 'manual' | 'substancia' }[] = [];
  const biblioteca: { modelo_catalogo: string; nome: string; nome_normalizado: string; categoria: CategoryKey }[] = [];
  const bibliotecaCodigos: { n: string; codigo: string }[] = [];

  for (const nome of nomes) {
    const n = normalize(nome);

    // Código do produto (pedido do usuário, 2026-11-01): o catálogo guarda o código que a
    // própria planilha de vendas traz — o mais frequente entre as vendas deste nome.
    const codigoCounts = new Map<string, number>();
    const grupoCounts = new Map<string, number>();
    for (const s of salesByNorm.get(n) ?? []) {
      const c = (s.codigo ?? '').trim();
      if (c) codigoCounts.set(c, (codigoCounts.get(c) ?? 0) + 1);
      if (s.grupo) grupoCounts.set(s.grupo, (grupoCounts.get(s.grupo) ?? 0) + 1);
    }
    let codigo: string | null = null;
    let melhorContagem = 0;
    codigoCounts.forEach((count, c) => {
      if (count > melhorContagem) {
        melhorContagem = count;
        codigo = c;
      }
    });

    // TODAS as linhas com esse nome (não só a primeira): havendo cópias antigas com
    // categorias diferentes, a primeira da ordem vencia e a escolha nova parecia "não pegar".
    const existentes = catalogByNorm.get(n) ?? [];

    // Histórico (aba Reclassificados): onde o sistema tinha este produto ANTES.
    // Catálogo manda (é o degrau 1 do motor); sem linha, vale a categoria mais comum
    // nas vendas já gravadas. Só vira registro se a categoria muda de fato.
    let categoriaDe: string | null = existentes[0]?.categoria ?? null;
    if (!categoriaDe) {
      let melhor = 0;
      grupoCounts.forEach((count, g) => {
        if (count > melhor) {
          melhor = count;
          categoriaDe = g;
        }
      });
    }
    if (categoriaDe !== categoria) {
      historico.push({ store_id: storeId, nome, nome_normalizado: n, codigo, categoria_de: categoriaDe, categoria_para: categoria, origem });
    }

    if (existentes.length > 0) {
      for (const row of existentes) {
        // Só preenche o código se o catálogo ainda não tinha um — nunca sobrescreve.
        if (codigo && !row.codigo) patchesComCodigo.push({ id: row.id, codigo });
        else if (row.categoria !== categoria) idsSoCategoria.push(row.id);
      }
    } else {
      novasLinhas.push({ store_id: storeId, nome, codigo, categoria, origem });
    }

    // Contribuição pra Biblioteca Compartilhada (melhor-esforço): quando a loja tem
    // modelo_catalogo, toda classificação também contribui, pra outra loja do grupo
    // consultar como sugestão. O código entra à parte e só se a biblioteca ainda não
    // tinha um (nunca sobrescreve o que outra loja já contribuiu).
    if (modeloCatalogo) {
      biblioteca.push({ modelo_catalogo: modeloCatalogo, nome, nome_normalizado: n, categoria });
      if (codigo) bibliotecaCodigos.push({ n, codigo });
    }
  }

  // Tamanhos pensados nos limites do banco: lista de ids no endereço do pedido (100 ids
  // ≈ 4 KB; 500 ≈ 18 KB, que muitos servidores recusam) e 8 s por pedido (cada linha da
  // biblioteca dispara o espelhamento para as lojas irmãs, ~0,12 s cada).
  const lotesCategoria = chunk(idsSoCategoria, 100);
  const lotesNovas = chunk(novasLinhas, 50);
  const lotesBiblioteca = chunk(biblioteca, 20);

  const targets = new Set(nomes.map((p) => normalize(p)));
  const ids = Array.from(targets)
    .flatMap((t) => salesByNorm.get(t) ?? [])
    .filter((s) => {
      if (!dateRange) return true;
      if (dateRange.from && (!s.dataISO || s.dataISO < dateRange.from)) return false;
      if (dateRange.to && (!s.dataISO || s.dataISO > dateRange.to)) return false;
      return true;
    })
    .map((s) => s.id);
  const lotesVendas = chunk(ids, 100);

  const total = lotesCategoria.length + patchesComCodigo.length + lotesNovas.length + lotesBiblioteca.length + lotesVendas.length || 1;
  let feitos = 0;
  const avancar = () => {
    feitos += 1;
    onProgress?.(feitos, total);
  };
  onProgress?.(0, total);

  // 1) Vendas já gravadas (sales.grupo só é gravado na importação e nunca recalculado).
  // Vem ANTES do catálogo de propósito: o produto só sai da lista de pendentes quando o
  // catálogo é gravado (último passo). Se algo falhar aqui, ele continua na lista e basta
  // tentar de novo — a regravação é idempotente e não deixa meia-gravação para trás.
  // Um lote por vez (não em paralelo): cada venda alterada refaz o subtotal do dia/colaborador no
  // banco, e lotes simultâneos disputam as mesmas linhas — o banco derrubava um deles com
  // "deadlock detected" (erro 500 em 30/12/2026).
  await runLimited(lotesVendas, 1, async (lote) => {
    await withRetry(async () => {
      const { error } = await supabase.from('sales').update({ grupo: categoria }).in('id', lote);
      if (error) throw error;
    });
    avancar();
  });

  // 2) Catálogo: trocar categoria (em lote), preencher código, inserir os novos (em lote).
  await runLimited(lotesCategoria, 2, async (lote) => {
    await withRetry(async () => {
      const { error } = await supabase.from('catalog').update({ categoria }).in('id', lote);
      if (error) throw error;
    });
    avancar();
  });
  await runLimited(patchesComCodigo, 4, async (p) => {
    await withRetry(async () => {
      const { error } = await supabase.from('catalog').update({ categoria, codigo: p.codigo }).eq('id', p.id);
      if (error) throw error;
    });
    avancar();
  });
  // Inserção SEM nova tentativa automática: se a resposta se perdesse depois de gravar,
  // repetir criaria linhas duplicadas. (Tentar de novo pelo botão é seguro: o catálogo
  // é relido antes e o que já entrou não é inserido outra vez.)
  await runLimited(lotesNovas, 2, async (lote) => {
    const { error } = await supabase.from('catalog').insert(lote);
    if (error) throw error;
    avancar();
  });

  // 3) Biblioteca compartilhada — melhor-esforço: falha aqui nunca derruba a reclassificação.
  await runLimited(lotesBiblioteca, 2, async (lote) => {
    await supabase.from('catalog_shared_library').upsert(lote, { onConflict: 'modelo_catalogo,nome_normalizado' });
    avancar();
  });
  if (modeloCatalogo && bibliotecaCodigos.length > 0) {
    await runLimited(bibliotecaCodigos, 4, async ({ n, codigo }) => {
      await supabase
        .from('catalog_shared_library')
        .update({ codigo })
        .eq('modelo_catalogo', modeloCatalogo)
        .eq('nome_normalizado', n)
        .is('codigo', null);
    });
  }

  // Melhor-esforço: o histórico é só registro — uma falha aqui nunca desfaz nem
  // derruba a reclassificação em si (catálogo e vendas já foram atualizados).
  for (const lote of chunk(historico, 500)) {
    const { error } = await supabase.from('catalog_reclassifications').insert(lote);
    if (error) break;
  }
  return ids.length;
}

export function useReclassifyProdutos(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: ReclassifyVars) => reclassifyProdutosRun(qc, storeId, vars),
    // onSettled (e não onSuccess): se a gravação falhar no meio, parte já foi gravada —
    // a tela precisa reler o catálogo de qualquer jeito, senão continua mostrando a lista
    // velha e o próximo clique repete o que já foi feito. Só espera o catálogo e o
    // histórico (rápidos); o histórico de vendas (grande) é relido em segundo plano.
    onSettled: async () => {
      void qc.invalidateQueries({ queryKey: ['sales'] });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['catalog'] }),
        qc.invalidateQueries({ queryKey: ['catalog_reclassifications'] }),
      ]);
    },
  });
}

/** Promove em massa produtos que a Lista de Vendas já resolve para uma
 * categoria (por qualquer tier do motor) mas que ainda não têm linha no
 * Catálogo (Tier 1) — aba "Da Lista de Vendas" em Produtos > Catálogo.
 * Diferente de useReclassifyProdutos: não existe `sales.grupo` para
 * retroagir (esses produtos já carregam a categoria certa), só o ganho de
 * tornar essa classificação instantânea/determinística nas próximas
 * importações em vez de sempre re-derivada por palavra-chave/heurística.
 * Quando a loja pertence a um modelo_catalogo, também contribui para
 * catalog_shared_library (mesmo upsert que useReclassifyProdutos já faz),
 * para que uma aprovação aqui beneficie as lojas irmãs do grupo também. */
export function useBulkPromoteFromSales(storeId: string | undefined, modeloCatalogo: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      produtos,
      categoria,
    }: {
      /** `codigo` opcional por produto — pedido explícito do usuário,
       * 2026-11-01: vem direto de `sales.codigo` (o caller já tem a venda
       * que resolveu esse produto em mãos), mesmo raciocínio de
       * useReclassifyProdutos — grava junto da categoria em vez de
       * descartar um código que a própria planilha de vendas já trazia. */
      produtos: { nome: string; codigo?: string | null }[];
      categoria: CategoryKey;
    }) => {
      if (!storeId) throw new Error('store not loaded');
      const { error } = await supabase
        .from('catalog')
        .insert(produtos.map(({ nome, codigo }) => ({ store_id: storeId, nome, codigo: codigo ?? null, categoria, origem: 'vendas' })));
      if (error) throw error;

      if (modeloCatalogo) {
        const { error: sharedError } = await supabase
          .from('catalog_shared_library')
          .upsert(
            produtos.map(({ nome }) => ({ modelo_catalogo: modeloCatalogo, nome, nome_normalizado: normalize(nome), categoria })),
            { onConflict: 'modelo_catalogo,nome_normalizado' },
          );
        if (sharedError) throw sharedError;

        // Código em chamada separada condicional (`.is('codigo', null)`) —
        // mesmo motivo de useReclassifyProdutos: o upsert acima nunca inclui
        // a coluna `codigo`, pra nunca sobrescrever com null um código que
        // outra loja do grupo já tinha contribuído antes.
        for (const { nome, codigo } of produtos) {
          if (!codigo) continue;
          // eslint-disable-next-line no-await-in-loop
          await supabase
            .from('catalog_shared_library')
            .update({ codigo })
            .eq('modelo_catalogo', modeloCatalogo)
            .eq('nome_normalizado', normalize(nome))
            .is('codigo', null);
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['catalog'] });
      qc.invalidateQueries({ queryKey: ['catalog_shared_library'] });
    },
  });
}

/** Aplica, em massa, sugestões de código vindas da Biblioteca Compartilhada
 * (catalog_shared_library) para produtos que esta loja já tem cadastrados
 * mas sem código — pedido explícito do usuário, 2026-11-01: "a loja que já
 * possui esse produto receber a atualização de código" vinda de outra loja
 * do mesmo modelo_catalogo. Sempre uma ação manual do ADM (nunca aplicado
 * sozinho) — ver painel "Sugestões de código do grupo" em Produtos >
 * Catálogo (aba Multilojas). `.is('codigo', null)` garante que nunca
 * sobrescreve um código que, por qualquer motivo, já tenha sido gravado
 * entre a sugestão aparecer na tela e o clique de confirmar. */
export function useApplySharedCodigo(storeId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itens: { catalogId: string; codigo: string }[]) => {
      if (!storeId) throw new Error('store not loaded');
      for (const { catalogId, codigo } of itens) {
        // eslint-disable-next-line no-await-in-loop
        const { error } = await supabase.from('catalog').update({ codigo }).eq('id', catalogId).eq('store_id', storeId).is('codigo', null);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['catalog'] }),
  });
}

/** Marca um tutorial como concluído para o perfil logado (função Tutoriais).
 * profileId precisa vir de useAuth() no chamador — RLS já garante que
 * ninguém grava tutorial_progress em nome de outro perfil, mas o insert em
 * si precisa do valor explícito, diferente de um select (que a policy
 * filtra sozinha). */
export function useMarkTutorialDone(profileId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tutorialId: string) => {
      if (!profileId) throw new Error('profile not loaded');
      // ignoreDuplicates faz um INSERT ... ON CONFLICT DO NOTHING — não
      // precisa de policy de UPDATE (só existe insert/select/delete em
      // tutorial_progress), e marcar de novo um tutorial já concluído não
      // deveria mudar `concluido_em` mesmo.
      const { error } = await supabase
        .from('tutorial_progress')
        .upsert({ profile_id: profileId, tutorial_id: tutorialId }, { onConflict: 'profile_id,tutorial_id', ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tutorial_progress'] }),
  });
}

/** Atualiza a `imagem_url` de um passo específico de um tutorial (função
 * Tutoriais), depois do upload do print em uploadTutorialStepImage. Reescreve
 * o array `passos` inteiro porque é um jsonb — não dá pra fazer update
 * parcial de um índice do array direto no Postgres via supabase-js. */
export function useUpdateTutorialStepImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tutorialId,
      passos,
      stepIndex,
      imagemUrl,
    }: {
      tutorialId: string;
      passos: { texto: string; imagem_url?: string | null }[];
      stepIndex: number;
      imagemUrl: string;
    }) => {
      const novosPassos = passos.map((p, i) => (i === stepIndex ? { ...p, imagem_url: imagemUrl } : p));
      const { error } = await supabase.from('tutorials').update({ passos: novosPassos }).eq('id', tutorialId);
      if (error) throw error;
      return novosPassos;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tutorials'] }),
  });
}

/** Área de Suporte — transfere a administração da loja atual para um
 * colaborador que já tem login (RPC security definer transfer_administration,
 * migration 0071). Ao concluir, o ADM que chamou deixa de existir como
 * profile daquela loja — o chamador deve encerrar a própria sessão logo em
 * seguida, já que ela não abre mais nada aqui. Sem invalidateQueries: a
 * sessão será encerrada antes de qualquer tela voltar a ler esse cache. */
export function useTransferAdministration() {
  return useMutation({
    mutationFn: async (collaboratorId: string) => {
      const { error } = await supabase.rpc('transfer_administration', { p_collaborator_id: collaboratorId });
      if (error) throw error;
    },
  });
}

/** Acesso Construtor (Fase 2) — entra (ou troca) na loja escolhida como
 * ADM, reaproveitando `profiles` (ver migration 0072): o próprio profile
 * do construtor passa a apontar pra essa loja, então toda a RLS/UI do
 * sistema já funciona sem mudança nenhuma. Invalida `profile` isoladamente
 * não é suficiente — quem lê o profile é o AuthContext, então o chamador
 * precisa chamar `refreshProfile()` (useAuth) depois do sucesso. */
export function useEnterStoreAsBuilder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (storeId: string) => {
      const { error } = await supabase.rpc('enter_store_as_builder', { p_store_id: storeId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}

/** Sai do modo Construtor — apaga o profile atual, voltando ao estado
 * "autenticado, sem loja" (a tela de seleção de loja volta a aparecer). */
export function useExitBuilderSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('exit_builder_session');
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}

/** Ciclo de uso (migration 0100) — inicia ou renova o ciclo de uma loja:
 * sempre uma linha NOVA em `store_billing_cycles` (nunca um update).
 * `startedAt` é opcional — quando omitido, usa hoje; o ADM CONSTRUTOR pode
 * escolher outra data de início pelo calendário na tela. `confirmed_by` é
 * preenchido pelo próprio banco (`default auth.uid()`) — só quem está em
 * `platform_builders` consegue inserir (RLS), então só o ADM CONSTRUTOR
 * chega a chamar isto. */
export function useStartOrRenewBillingCycle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      storeId,
      cycleType,
      startedAt,
    }: {
      storeId: string;
      cycleType: BillingCycleType;
      startedAt?: string;
    }) => {
      const resolvedStartedAt = startedAt || todayISO();
      const endsAt = addDaysISO(resolvedStartedAt, BILLING_CYCLE_DAYS[cycleType]);
      const { error } = await supabase.from('store_billing_cycles').insert({
        store_id: storeId,
        cycle_type: cycleType,
        started_at: resolvedStartedAt,
        ends_at: endsAt,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['stores_billing_for_builder'] }),
  });
}

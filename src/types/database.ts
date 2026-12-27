export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_transfers: {
        Row: {
          created_at: string
          from_user_id: string
          id: string
          store_id: string
          to_user_id: string
        }
        Insert: {
          created_at?: string
          from_user_id: string
          id?: string
          store_id: string
          to_user_id: string
        }
        Update: {
          created_at?: string
          from_user_id?: string
          id?: string
          store_id?: string
          to_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_transfers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_group_goals: {
        Row: {
          category_type_id: string
          grupo: string
          id: string
          meta1: number
          meta2: number
          meta3: number
          peso: number
          store_id: string
        }
        Insert: {
          category_type_id: string
          grupo: string
          id?: string
          meta1?: number
          meta2?: number
          meta3?: number
          peso?: number
          store_id: string
        }
        Update: {
          category_type_id?: string
          grupo?: string
          id?: string
          meta1?: number
          meta2?: number
          meta3?: number
          peso?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_group_goals_category_type_id_fkey"
            columns: ["category_type_id"]
            isOneToOne: false
            referencedRelation: "category_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bio_group_goals_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_groups: {
        Row: {
          category_type_id: string
          created_at: string
          grupo: string
          id: string
          nome: string
          palavras: string[]
          store_id: string
        }
        Insert: {
          category_type_id: string
          created_at?: string
          grupo: string
          id?: string
          nome: string
          palavras?: string[]
          store_id: string
        }
        Update: {
          category_type_id?: string
          created_at?: string
          grupo?: string
          id?: string
          nome?: string
          palavras?: string[]
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_groups_category_type_id_fkey"
            columns: ["category_type_id"]
            isOneToOne: false
            referencedRelation: "category_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bio_groups_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_keywords: {
        Row: {
          categoria: string
          created_at: string
          id: string
          palavra: string
          store_id: string
        }
        Insert: {
          categoria: string
          created_at?: string
          id?: string
          palavra: string
          store_id: string
        }
        Update: {
          categoria?: string
          created_at?: string
          id?: string
          palavra?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_keywords_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      builder_store_switches: {
        Row: {
          id: string
          store_id: string
          switched_at: string
          user_id: string
        }
        Insert: {
          id?: string
          store_id: string
          switched_at?: string
          user_id: string
        }
        Update: {
          id?: string
          store_id?: string
          switched_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "builder_store_switches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog: {
        Row: {
          categoria: string
          codigo: string | null
          created_at: string
          id: string
          nome: string
          origem: string
          store_id: string
        }
        Insert: {
          categoria: string
          codigo?: string | null
          created_at?: string
          id?: string
          nome: string
          origem?: string
          store_id: string
        }
        Update: {
          categoria?: string
          codigo?: string | null
          created_at?: string
          id?: string
          nome?: string
          origem?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_correction_log: {
        Row: {
          aplicado_em: string
          categoria: string
          id: string
          modelo_catalogo: string
          produto: string
          store_id: string
          vendas_afetadas: number
        }
        Insert: {
          aplicado_em?: string
          categoria: string
          id?: string
          modelo_catalogo: string
          produto: string
          store_id: string
          vendas_afetadas?: number
        }
        Update: {
          aplicado_em?: string
          categoria?: string
          id?: string
          modelo_catalogo?: string
          produto?: string
          store_id?: string
          vendas_afetadas?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_correction_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_reclassifications: {
        Row: {
          categoria_de: string | null
          categoria_para: string
          codigo: string | null
          created_at: string
          created_by: string | null
          id: string
          nome: string
          nome_normalizado: string
          origem: string
          store_id: string
        }
        Insert: {
          categoria_de?: string | null
          categoria_para: string
          codigo?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nome: string
          nome_normalizado: string
          origem?: string
          store_id: string
        }
        Update: {
          categoria_de?: string | null
          categoria_para?: string
          codigo?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          nome?: string
          nome_normalizado?: string
          origem?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_reclassifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_shared_library: {
        Row: {
          atualizado_em: string
          categoria: string
          codigo: string | null
          contribuicoes: number
          id: string
          modelo_catalogo: string
          nome: string
          nome_normalizado: string
        }
        Insert: {
          atualizado_em?: string
          categoria: string
          codigo?: string | null
          contribuicoes?: number
          id?: string
          modelo_catalogo: string
          nome: string
          nome_normalizado: string
        }
        Update: {
          atualizado_em?: string
          categoria?: string
          codigo?: string | null
          contribuicoes?: number
          id?: string
          modelo_catalogo?: string
          nome?: string
          nome_normalizado?: string
        }
        Relationships: []
      }
      category_labels: {
        Row: {
          category_key: string
          id: string
          label: string
          store_id: string
        }
        Insert: {
          category_key: string
          id?: string
          label: string
          store_id: string
        }
        Update: {
          category_key?: string
          id?: string
          label?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_labels_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      category_types: {
        Row: {
          ativo: boolean
          chave: string
          conquista_tiers: number[] | null
          created_at: string
          icone_url: string | null
          id: string
          nome: string
          setores_elegiveis: string[]
          sistema: boolean
          store_id: string
        }
        Insert: {
          ativo?: boolean
          chave: string
          conquista_tiers?: number[] | null
          created_at?: string
          icone_url?: string | null
          id?: string
          nome: string
          setores_elegiveis?: string[]
          sistema?: boolean
          store_id: string
        }
        Update: {
          ativo?: boolean
          chave?: string
          conquista_tiers?: number[] | null
          created_at?: string
          icone_url?: string | null
          id?: string
          nome?: string
          setores_elegiveis?: string[]
          sistema?: boolean
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_types_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      client_error_reports: {
        Row: {
          created_at: string
          id: string
          message: string
          profile_id: string | null
          stack: string | null
          store_id: string
          url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          profile_id?: string | null
          stack?: string | null
          store_id: string
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          profile_id?: string | null
          stack?: string | null
          store_id?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_error_reports_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_error_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      client_service_imports: {
        Row: {
          created_at: string
          file_name: string | null
          id: string
          row_count: number
          store_id: string
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          id?: string
          row_count?: number
          store_id: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          id?: string
          row_count?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_service_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      client_service_records: {
        Row: {
          atendimentos: number
          collaborator_id: string
          created_at: string
          data: string
          id: string
          import_id: string | null
          store_id: string
          updated_at: string
        }
        Insert: {
          atendimentos: number
          collaborator_id: string
          created_at?: string
          data: string
          id?: string
          import_id?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          atendimentos?: number
          collaborator_id?: string
          created_at?: string
          data?: string
          id?: string
          import_id?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_service_records_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_service_records_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "client_service_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_service_records_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborators: {
        Row: {
          apelido: string | null
          categorias_visitante: string[]
          celular: string | null
          created_at: string
          data_nascimento: string | null
          foto_conquista_url: string | null
          foto_url: string | null
          id: string
          matricula: string
          meta_individual: number
          nome: string
          setor: string | null
          store_id: string
          username: string | null
        }
        Insert: {
          apelido?: string | null
          categorias_visitante?: string[]
          celular?: string | null
          created_at?: string
          data_nascimento?: string | null
          foto_conquista_url?: string | null
          foto_url?: string | null
          id?: string
          matricula: string
          meta_individual?: number
          nome: string
          setor?: string | null
          store_id: string
          username?: string | null
        }
        Update: {
          apelido?: string | null
          categorias_visitante?: string[]
          celular?: string | null
          created_at?: string
          data_nascimento?: string | null
          foto_conquista_url?: string | null
          foto_url?: string | null
          id?: string
          matricula?: string
          meta_individual?: number
          nome?: string
          setor?: string | null
          store_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "collaborators_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      commission_rates: {
        Row: {
          ativo: boolean
          categoria: string
          id: string
          percentual: number
          slot: number
          store_id: string
        }
        Insert: {
          ativo?: boolean
          categoria: string
          id?: string
          percentual?: number
          slot?: number
          store_id: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          id?: string
          percentual?: number
          slot?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commission_rates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      conquista_card_templates: {
        Row: {
          background_url: string
          created_at: string
          foto: Json
          id: string
          is_default: boolean
          logo: Json
          logo_scale: number | null
          logo_url: string | null
          mostrar_logo: boolean
          name: string
          store_id: string
          text_font_family: string | null
          text_layers: Json | null
          texto: Json | null
        }
        Insert: {
          background_url: string
          created_at?: string
          foto: Json
          id?: string
          is_default?: boolean
          logo: Json
          logo_scale?: number | null
          logo_url?: string | null
          mostrar_logo?: boolean
          name: string
          store_id: string
          text_font_family?: string | null
          text_layers?: Json | null
          texto?: Json | null
        }
        Update: {
          background_url?: string
          created_at?: string
          foto?: Json
          id?: string
          is_default?: boolean
          logo?: Json
          logo_scale?: number | null
          logo_url?: string | null
          mostrar_logo?: boolean
          name?: string
          store_id?: string
          text_font_family?: string | null
          text_layers?: Json | null
          texto?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "conquista_card_templates_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      conquista_super_metas: {
        Row: {
          categoria: string
          collaborator_id: string
          id: string
          store_id: string
          valor: number
        }
        Insert: {
          categoria: string
          collaborator_id: string
          id?: string
          store_id: string
          valor?: number
        }
        Update: {
          categoria?: string
          collaborator_id?: string
          id?: string
          store_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "conquista_super_metas_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conquista_super_metas_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      dsm_imports: {
        Row: {
          created_at: string
          duplicate_count: number
          file_name: string | null
          id: string
          origem: string
          row_count: number
          store_id: string
        }
        Insert: {
          created_at?: string
          duplicate_count?: number
          file_name?: string | null
          id?: string
          origem: string
          row_count?: number
          store_id: string
        }
        Update: {
          created_at?: string
          duplicate_count?: number
          file_name?: string | null
          id?: string
          origem?: string
          row_count?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dsm_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      dsm_records: {
        Row: {
          collaborator_id: string
          created_at: string
          data: string
          id: string
          import_id: string | null
          quantidade: number
          store_id: string
        }
        Insert: {
          collaborator_id: string
          created_at?: string
          data: string
          id?: string
          import_id?: string | null
          quantidade: number
          store_id: string
        }
        Update: {
          collaborator_id?: string
          created_at?: string
          data?: string
          id?: string
          import_id?: string | null
          quantidade?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dsm_records_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dsm_records_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "dsm_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dsm_records_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      dynamics: {
        Row: {
          categorias_produtos: Json
          created_at: string
          data_fim: string
          data_inicio: string
          descricao: string
          id: string
          marca: string | null
          medida_label: string
          meta_modo: string
          meta_valor: number
          metas_individuais: Json
          metrica: string
          multiplicador_ativo: boolean
          multiplicador_valor: number
          participantes: string[]
          produtos: string[]
          setor_alvo: string
          store_id: string
          titulo: string
        }
        Insert: {
          categorias_produtos?: Json
          created_at?: string
          data_fim: string
          data_inicio: string
          descricao?: string
          id?: string
          marca?: string | null
          medida_label?: string
          meta_modo?: string
          meta_valor?: number
          metas_individuais?: Json
          metrica?: string
          multiplicador_ativo?: boolean
          multiplicador_valor?: number
          participantes?: string[]
          produtos?: string[]
          setor_alvo?: string
          store_id: string
          titulo: string
        }
        Update: {
          categorias_produtos?: Json
          created_at?: string
          data_fim?: string
          data_inicio?: string
          descricao?: string
          id?: string
          marca?: string | null
          medida_label?: string
          meta_modo?: string
          meta_valor?: number
          metas_individuais?: Json
          metrica?: string
          multiplicador_ativo?: boolean
          multiplicador_valor?: number
          participantes?: string[]
          produtos?: string[]
          setor_alvo?: string
          store_id?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "dynamics_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      exclusive_brands: {
        Row: {
          created_at: string
          id: string
          palavra: string
          store_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          palavra: string
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          palavra?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exclusive_brands_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      function_icons: {
        Row: {
          function_key: string
          icon_url: string | null
          id: string
          store_id: string
        }
        Insert: {
          function_key: string
          icon_url?: string | null
          id?: string
          store_id: string
        }
        Update: {
          function_key?: string
          icon_url?: string | null
          id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "function_icons_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      generic_substances: {
        Row: {
          created_at: string
          id: string
          nome: string
          store_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generic_substances_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          auto_redistribuir: boolean
          categoria: string
          diaria: number
          id: string
          mensal: number
          metrica: string
          store_id: string
          super_meta: number
          super_meta_auto: boolean
        }
        Insert: {
          auto_redistribuir?: boolean
          categoria: string
          diaria?: number
          id?: string
          mensal?: number
          metrica?: string
          store_id: string
          super_meta?: number
          super_meta_auto?: boolean
        }
        Update: {
          auto_redistribuir?: boolean
          categoria?: string
          diaria?: number
          id?: string
          mensal?: number
          metrica?: string
          store_id?: string
          super_meta?: number
          super_meta_auto?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "goals_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      help_tips: {
        Row: {
          ativo: boolean
          chave: string
          created_at: string
          id: string
          texto: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          chave: string
          created_at?: string
          id?: string
          texto: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          chave?: string
          created_at?: string
          id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: []
      }
      import_field_overrides: {
        Row: {
          field: string
          id: string
          store_id: string
          terms: string[]
        }
        Insert: {
          field: string
          id?: string
          store_id: string
          terms?: string[]
        }
        Update: {
          field?: string
          id?: string
          store_id?: string
          terms?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "import_field_overrides_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      individual_goals: {
        Row: {
          categoria: string
          collaborator_id: string
          id: string
          participa: boolean
          store_id: string
          valor_meta: number
          valor_super: number
        }
        Insert: {
          categoria: string
          collaborator_id: string
          id?: string
          participa?: boolean
          store_id: string
          valor_meta?: number
          valor_super?: number
        }
        Update: {
          categoria?: string
          collaborator_id?: string
          id?: string
          participa?: boolean
          store_id?: string
          valor_meta?: number
          valor_super?: number
        }
        Relationships: [
          {
            foreignKeyName: "individual_goals_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "individual_goals_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_schedules: {
        Row: {
          ativo: boolean
          created_at: string
          dias: Json
          hora: string
          id: string
          last_sent_date: string | null
          store_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          dias?: Json
          hora: string
          id?: string
          last_sent_date?: string | null
          store_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          dias?: Json
          hora?: string
          id?: string
          last_sent_date?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_schedules_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          audience: string
          body: string
          collaborator_id: string | null
          created_at: string
          data: Json
          id: string
          read_at: string | null
          sent_at: string | null
          store_id: string
          title: string
        }
        Insert: {
          audience?: string
          body: string
          collaborator_id?: string | null
          created_at?: string
          data?: Json
          id?: string
          read_at?: string | null
          sent_at?: string | null
          store_id: string
          title: string
        }
        Update: {
          audience?: string
          body?: string
          collaborator_id?: string | null
          created_at?: string
          data?: Json
          id?: string
          read_at?: string | null
          sent_at?: string | null
          store_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      password_requests: {
        Row: {
          collaborator_id: string
          created_at: string
          id: string
          resolved_at: string | null
          status: string
          store_id: string
        }
        Insert: {
          collaborator_id: string
          created_at?: string
          id?: string
          resolved_at?: string | null
          status?: string
          store_id: string
        }
        Update: {
          collaborator_id?: string
          created_at?: string
          id?: string
          resolved_at?: string | null
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_requests_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "password_requests_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_builders: {
        Row: {
          created_at: string
          label: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          label?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          label?: string | null
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          categoria: string
          created_at: string
          id: string
          nome: string
          padrao: string | null
          palavras: string[]
          store_id: string
        }
        Insert: {
          categoria: string
          created_at?: string
          id?: string
          nome: string
          padrao?: string | null
          palavras?: string[]
          store_id: string
        }
        Update: {
          categoria?: string
          created_at?: string
          id?: string
          nome?: string
          padrao?: string | null
          palavras?: string[]
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          collaborator_id: string | null
          created_at: string
          id: string
          role: string
          store_id: string
          username: string | null
        }
        Insert: {
          collaborator_id?: string | null
          created_at?: string
          id: string
          role: string
          store_id: string
          username?: string | null
        }
        Update: {
          collaborator_id?: string | null
          created_at?: string
          id?: string
          role?: string
          store_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          collaborator_id: string
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
        }
        Insert: {
          collaborator_id: string
          created_at?: string
          id?: string
          platform: string
          token: string
          updated_at?: string
        }
        Update: {
          collaborator_id?: string
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_collaborator_id_fkey"
            columns: ["collaborator_id"]
            isOneToOne: false
            referencedRelation: "collaborators"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_hits: {
        Row: {
          bucket: string
          hit_at: string
          id: number
        }
        Insert: {
          bucket: string
          hit_at?: string
          id?: never
        }
        Update: {
          bucket?: string
          hit_at?: string
          id?: never
        }
        Relationships: []
      }
      sales: {
        Row: {
          classification_tier: number | null
          codigo: string | null
          created_at: string
          data_iso: string | null
          data_raw: string | null
          grupo: string | null
          id: string
          import_id: string | null
          matricula: string
          produto: string
          qtd: number
          store_id: string
          valor: number
          vendedor: string
        }
        Insert: {
          classification_tier?: number | null
          codigo?: string | null
          created_at?: string
          data_iso?: string | null
          data_raw?: string | null
          grupo?: string | null
          id?: string
          import_id?: string | null
          matricula: string
          produto: string
          qtd?: number
          store_id: string
          valor?: number
          vendedor?: string
        }
        Update: {
          classification_tier?: number | null
          codigo?: string | null
          created_at?: string
          data_iso?: string | null
          data_raw?: string | null
          grupo?: string | null
          id?: string
          import_id?: string | null
          matricula?: string
          produto?: string
          qtd?: number
          store_id?: string
          valor?: number
          vendedor?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "sales_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_archive_categories: {
        Row: {
          categoria: string
          created_at: string
          id: string
          itens_total: number
          store_id: string
          valor_total: number
          vendas_total: number
          year_month: string
        }
        Insert: {
          categoria: string
          created_at?: string
          id?: string
          itens_total?: number
          store_id: string
          valor_total?: number
          vendas_total?: number
          year_month: string
        }
        Update: {
          categoria?: string
          created_at?: string
          id?: string
          itens_total?: number
          store_id?: string
          valor_total?: number
          vendas_total?: number
          year_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_archive_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_archive_collaborators: {
        Row: {
          created_at: string
          id: string
          itens_total: number
          matricula: string
          nome: string
          store_id: string
          valor_total: number
          year_month: string
        }
        Insert: {
          created_at?: string
          id?: string
          itens_total?: number
          matricula: string
          nome: string
          store_id: string
          valor_total?: number
          year_month: string
        }
        Update: {
          created_at?: string
          id?: string
          itens_total?: number
          matricula?: string
          nome?: string
          store_id?: string
          valor_total?: number
          year_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_archive_collaborators_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_category_totals_daily: {
        Row: {
          categoria: string
          data_iso: string
          itens_total: number
          matricula: string
          store_id: string
          valor_total: number
        }
        Insert: {
          categoria: string
          data_iso: string
          itens_total?: number
          matricula: string
          store_id: string
          valor_total?: number
        }
        Update: {
          categoria?: string
          data_iso?: string
          itens_total?: number
          matricula?: string
          store_id?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_category_totals_daily_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_import_locks: {
        Row: {
          locked_at: string
          store_id: string
          token: string
        }
        Insert: {
          locked_at?: string
          store_id: string
          token?: string
        }
        Update: {
          locked_at?: string
          store_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_import_locks_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_imports: {
        Row: {
          created_at: string
          duplicate_count: number
          file_hash: string
          file_name: string
          id: string
          inserted_rows: number
          invalid_date_count: number
          processing_ms: number | null
          row_count: number
          store_id: string
          unclassified_count: number
          unmatched_seller_count: number
        }
        Insert: {
          created_at?: string
          duplicate_count?: number
          file_hash: string
          file_name: string
          id?: string
          inserted_rows?: number
          invalid_date_count?: number
          processing_ms?: number | null
          row_count?: number
          store_id: string
          unclassified_count?: number
          unmatched_seller_count?: number
        }
        Update: {
          created_at?: string
          duplicate_count?: number
          file_hash?: string
          file_name?: string
          id?: string
          inserted_rows?: number
          invalid_date_count?: number
          processing_ms?: number | null
          row_count?: number
          store_id?: string
          unclassified_count?: number
          unmatched_seller_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_imports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_timeline_points: {
        Row: {
          captured_at: string
          data_iso: string
          id: string
          import_id: string | null
          store_id: string
          totals: Json
        }
        Insert: {
          captured_at?: string
          data_iso: string
          id?: string
          import_id?: string | null
          store_id: string
          totals: Json
        }
        Update: {
          captured_at?: string
          data_iso?: string
          id?: string
          import_id?: string | null
          store_id?: string
          totals?: Json
        }
        Relationships: [
          {
            foreignKeyName: "sales_timeline_points_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "sales_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_timeline_points_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      special_lists: {
        Row: {
          created_at: string
          id: string
          nome: string
          palavras: string[]
          store_id: string
          tipo: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          palavras?: string[]
          store_id: string
          tipo: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          palavras?: string[]
          store_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "special_lists_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_billing_cycles: {
        Row: {
          confirmed_by: string
          created_at: string
          cycle_type: string
          ends_at: string
          id: string
          started_at: string
          store_id: string
        }
        Insert: {
          confirmed_by?: string
          created_at?: string
          cycle_type: string
          ends_at: string
          id?: string
          started_at: string
          store_id: string
        }
        Update: {
          confirmed_by?: string
          created_at?: string
          cycle_type?: string
          ends_at?: string
          id?: string
          started_at?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_billing_cycles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          bio_weights: Json
          brilho: number
          catalog_group_scan_last_date: string | null
          cor_destaque: string
          feriados_datas: string[]
          hidden_categories: string[]
          hidden_screens: string[]
          horario: Json
          meta_geral_fallback: number
          modelo_ranking: string
          notify_on_sales_import: boolean
          ranking_moderno: boolean
          ranking_podium_bg_url: string | null
          ranking_podium_spots: Json | null
          store_id: string
          substances_scan_last_count: number
          substances_scan_last_run: string | null
          tema: string
        }
        Insert: {
          bio_weights?: Json
          brilho?: number
          catalog_group_scan_last_date?: string | null
          cor_destaque?: string
          feriados_datas?: string[]
          hidden_categories?: string[]
          hidden_screens?: string[]
          horario?: Json
          meta_geral_fallback?: number
          modelo_ranking?: string
          notify_on_sales_import?: boolean
          ranking_moderno?: boolean
          ranking_podium_bg_url?: string | null
          ranking_podium_spots?: Json | null
          store_id: string
          substances_scan_last_count?: number
          substances_scan_last_run?: string | null
          tema?: string
        }
        Update: {
          bio_weights?: Json
          brilho?: number
          catalog_group_scan_last_date?: string | null
          cor_destaque?: string
          feriados_datas?: string[]
          hidden_categories?: string[]
          hidden_screens?: string[]
          horario?: Json
          meta_geral_fallback?: number
          modelo_ranking?: string
          notify_on_sales_import?: boolean
          ranking_moderno?: boolean
          ranking_podium_bg_url?: string | null
          ranking_podium_spots?: Json | null
          store_id?: string
          substances_scan_last_count?: number
          substances_scan_last_run?: string | null
          tema?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_settings_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          admin_email: string
          created_at: string
          id: string
          logo_url: string | null
          mensagem: string
          modelo_catalogo: string | null
          nome_equipe: string
          nome_loja: string
          numero_loja: string
          status: string
          whatsapp: string
          whatsapp_group_link: string
        }
        Insert: {
          admin_email: string
          created_at?: string
          id?: string
          logo_url?: string | null
          mensagem?: string
          modelo_catalogo?: string | null
          nome_equipe?: string
          nome_loja?: string
          numero_loja?: string
          status?: string
          whatsapp?: string
          whatsapp_group_link?: string
        }
        Update: {
          admin_email?: string
          created_at?: string
          id?: string
          logo_url?: string | null
          mensagem?: string
          modelo_catalogo?: string | null
          nome_equipe?: string
          nome_loja?: string
          numero_loja?: string
          status?: string
          whatsapp?: string
          whatsapp_group_link?: string
        }
        Relationships: []
      }
      tutorial_progress: {
        Row: {
          concluido_em: string
          profile_id: string
          tutorial_id: string
        }
        Insert: {
          concluido_em?: string
          profile_id: string
          tutorial_id: string
        }
        Update: {
          concluido_em?: string
          profile_id?: string
          tutorial_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutorial_progress_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutorial_progress_tutorial_id_fkey"
            columns: ["tutorial_id"]
            isOneToOne: false
            referencedRelation: "tutorials"
            referencedColumns: ["id"]
          },
        ]
      }
      tutorials: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string
          duracao_min: number
          grupo: string
          id: string
          nivel: string
          ordem: number
          passos: Json
          perfil_alvo: string
          resumo: string
          titulo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string
          duracao_min?: number
          grupo: string
          id?: string
          nivel: string
          ordem?: number
          passos?: Json
          perfil_alvo?: string
          resumo: string
          titulo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string
          duracao_min?: number
          grupo?: string
          id?: string
          nivel?: string
          ordem?: number
          passos?: Json
          perfil_alvo?: string
          resumo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _rate_limit_client_ip: { Args: never; Returns: string }
      apply_catalog_correction: {
        Args: {
          p_categoria: string
          p_modelo_catalogo: string
          p_produto: string
        }
        Returns: number
      }
      archive_old_sales: { Args: never; Returns: Json }
      archive_old_sales_for_store: {
        Args: { cutoff: string; store_id_param: string }
        Returns: Json
      }
      category_display_label: { Args: { categoria: string }; Returns: string }
      category_display_order: { Args: { categoria: string }; Returns: number }
      check_rate_limit: {
        Args: { p_bucket: string; p_max_hits: number; p_window_seconds: number }
        Returns: boolean
      }
      classify_bio: {
        Args: { produto: string; store_id_param: string }
        Returns: string
      }
      classify_bio_for_category: {
        Args: { category_type_id_param: string; produto: string }
        Returns: string
      }
      classify_bio_for_category_batch: {
        Args: { category_type_id_param: string; produtos: string[] }
        Returns: {
          grupo: string
          produto: string
        }[]
      }
      current_collaborator_id: { Args: never; Returns: string }
      current_collaborator_matricula: { Args: never; Returns: string }
      current_role: { Args: never; Returns: string }
      current_store_id: { Args: never; Returns: string }
      daily_items_sold_by_collaborator: {
        Args: { ate: string; desde: string }
        Returns: {
          data_iso: string
          matricula: string
          total_qtd: number
        }[]
      }
      dispatch_import_notification_for_collaborator: {
        Args: {
          apelido_param: string
          chip_keywords: string[]
          collaborator_id_param: string
          dia: string
          levmel_keywords: string[]
          matricula_param: string
          nome_param: string
          setor_param: string
          store_id_param: string
        }
        Returns: undefined
      }
      dispatch_sales_notification_for_collaborator: {
        Args: {
          chip_keywords: string[]
          collaborator_id_param: string
          hoje: string
          levmel_keywords: string[]
          matricula_param: string
          store_id_param: string
        }
        Returns: undefined
      }
      dispatch_sales_notifications: { Args: never; Returns: Json }
      dispatch_sales_notifications_for_schedule: {
        Args: {
          schedule_row: Database["public"]["Tables"]["notification_schedules"]["Row"]
        }
        Returns: undefined
      }
      dispatch_todays_import_notifications: {
        Args: { p_import_id: string }
        Returns: undefined
      }
      distinct_products_in_sales: {
        Args: never
        Returns: {
          codigo: string
          produto: string
        }[]
      }
      enter_store_as_builder: {
        Args: { p_store_id: string }
        Returns: undefined
      }
      exit_builder_session: { Args: never; Returns: undefined }
      format_money_brl: { Args: { v: number }; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      is_platform_builder: { Args: never; Returns: boolean }
      last_sale_date_by_collaborator: {
        Args: never
        Returns: {
          last_sale_date: string
          matricula: string
        }[]
      }
      list_store_collaborators: {
        Args: never
        Returns: {
          apelido: string
          categorias_visitante: string[]
          celular: string
          created_at: string
          data_nascimento: string
          foto_conquista_url: string
          foto_url: string
          id: string
          matricula: string
          meta_individual: number
          nome: string
          setor: string
          store_id: string
          username: string
        }[]
      }
      list_stores_billing_for_builder: {
        Args: never
        Returns: {
          cycle_type: string
          ends_at: string
          nome_loja: string
          numero_loja: string
          started_at: string
          status: string
          store_id: string
        }[]
      }
      list_stores_for_builder: {
        Args: never
        Returns: {
          id: string
          nome_loja: string
          numero_loja: string
        }[]
      }
      matches_special_list: {
        Args: { keywords: string[]; produto: string }
        Returns: boolean
      }
      mobile_category_totals: {
        Args: { from_iso: string; to_iso: string }
        Returns: {
          categoria: string
          itens_total: number
          matricula: string
          valor_total: number
        }[]
      }
      normalize_text: { Args: { input: string }; Returns: string }
      notify_admin_birthdays: { Args: never; Returns: undefined }
      remove_inactive_collaborators: { Args: never; Returns: undefined }
      record_sales_timeline_point: { Args: { p_import_id: string }; Returns: number }
      resolve_admin_email: { Args: { p_username: string }; Returns: string }
      resolve_collaborator_email: {
        Args: { p_matricula: string }
        Returns: string
      }
      run_catalog_group_scan: { Args: never; Returns: Json }
      run_generic_substances_scan: { Args: never; Returns: Json }
      sales_month_totals: {
        Args: never
        Returns: {
          itens_total: number
          valor_total: number
          vendas_total: number
          year_month: string
        }[]
      }
      sector_base_categories: {
        Args: { setor_param: string }
        Returns: string[]
      }
      transfer_administration: {
        Args: { p_collaborator_id: string }
        Returns: undefined
      }
      try_acquire_sales_import_lock: {
        Args: { p_store_id: string }
        Returns: string
      }
      update_own_admin_username: {
        Args: { new_username: string }
        Returns: undefined
      }
      update_own_collaborator_photo: {
        Args: { new_foto_conquista_url: string; new_foto_url: string }
        Returns: undefined
      }
      update_own_collaborator_username: {
        Args: { new_username: string }
        Returns: undefined
      }
      ultimo_backup_automatico: { Args: never; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

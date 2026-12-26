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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      companies: {
        Row: {
          active: boolean
          address: string | null
          billing_type: string
          city: string | null
          created_at: string
          google_review_points: number
          google_review_url: string | null
          id: string
          instagram: string | null
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          monthly_fee: number
          name: string
          plan: string
          points_per_real: number
          points_photo: number
          proximity_radius_meters: number
          referral_points: number
          slug: string
          state: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          billing_type?: string
          city?: string | null
          created_at?: string
          google_review_points?: number
          google_review_url?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          monthly_fee?: number
          name: string
          plan?: string
          points_per_real?: number
          points_photo?: number
          proximity_radius_meters?: number
          referral_points?: number
          slug: string
          state?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          billing_type?: string
          city?: string | null
          created_at?: string
          google_review_points?: number
          google_review_url?: string | null
          id?: string
          instagram?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          monthly_fee?: number
          name?: string
          plan?: string
          points_per_real?: number
          points_photo?: number
          proximity_radius_meters?: number
          referral_points?: number
          slug?: string
          state?: string | null
        }
        Relationships: []
      }
      company_owners: {
        Row: {
          company_id: string
          created_at: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_owners_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_invite_codes: {
        Row: {
          code: string
          created_at: string
          customer_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          customer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_invite_codes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string
          points_balance: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          customer_id: string
          points_balance?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string
          points_balance?: number
        }
        Relationships: [
          {
            foreignKeyName: "memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_milestones: {
        Row: {
          company_id: string
          milestone: number
          reached_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          milestone: number
          reached_at?: string
        }
        Update: {
          company_id?: string
          milestone?: number
          reached_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_milestones_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          member_milestones: boolean
          nearby_stores: boolean
          new_promotions: boolean
          new_rewards: boolean
          new_stores: boolean
          updated_at: string
          user_id: string
          weekly_ranking: boolean
          weekly_rewards: boolean
        }
        ComputedFields: never
        Insert: {
          member_milestones?: boolean
          nearby_stores?: boolean
          new_promotions?: boolean
          new_rewards?: boolean
          new_stores?: boolean
          updated_at?: string
          user_id: string
          weekly_ranking?: boolean
          weekly_rewards?: boolean
        }
        Update: {
          member_milestones?: boolean
          nearby_stores?: boolean
          new_promotions?: boolean
          new_rewards?: boolean
          new_stores?: boolean
          updated_at?: string
          user_id?: string
          weekly_ranking?: boolean
          weekly_rewards?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          body: string
          company_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          metadata: NonNullable<Json>
          push_sent_at: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          body: string
          company_id?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          metadata?: NonNullable<Json>
          push_sent_at?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          body?: string
          company_id?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          metadata?: NonNullable<Json>
          push_sent_at?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_submissions: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string
          id: string
          image_path: string
          instagram_handle: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["photo_status"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          customer_id: string
          id?: string
          image_path: string
          instagram_handle?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["photo_status"]
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          image_path?: string
          instagram_handle?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["photo_status"]
        }
        Relationships: [
          {
            foreignKeyName: "photo_submissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_submissions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          city: string | null
          first_purchase_at: string | null
          full_name: string | null
          id: string
          instagram: string | null
          phone: string | null
          qr_token: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          first_purchase_at?: string | null
          full_name?: string | null
          id: string
          instagram?: string | null
          phone?: string | null
          qr_token?: string
        }
        Update: {
          city?: string | null
          first_purchase_at?: string | null
          full_name?: string | null
          id?: string
          instagram?: string | null
          phone?: string | null
          qr_token?: string
        }
        Relationships: []
      }
      promotion_codes: {
        Row: {
          code: string
          company_id: string
          created_at: string
          customer_id: string
          expires_at: string
          id: string
          promotion_id: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          company_id: string
          created_at?: string
          customer_id: string
          expires_at: string
          id?: string
          promotion_id: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          customer_id?: string
          expires_at?: string
          id?: string
          promotion_id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_codes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_codes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_codes_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          buy_qty: number | null
          company_id: string
          created_at: string
          description: string | null
          discount_type: string | null
          discount_value: number | null
          ends_at: string
          gift: string | null
          id: string
          kind: string
          max_uses: number | null
          pay_qty: number | null
          per_customer_limit: number
          starts_at: string
          status: string
          title: string
          updated_at: string
          uses_count: number
        }
        ComputedFields: never
        Insert: {
          buy_qty?: number | null
          company_id: string
          created_at?: string
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          ends_at: string
          gift?: string | null
          id?: string
          kind: string
          max_uses?: number | null
          pay_qty?: number | null
          per_customer_limit?: number
          starts_at?: string
          status?: string
          title: string
          updated_at?: string
          uses_count?: number
        }
        Update: {
          buy_qty?: number | null
          company_id?: string
          created_at?: string
          description?: string | null
          discount_type?: string | null
          discount_value?: number | null
          ends_at?: string
          gift?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          pay_qty?: number | null
          per_customer_limit?: number
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "promotions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reactivation_actions: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          source: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactivation_actions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactivation_actions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          code: string
          company_id: string
          created_at: string
          customer_id: string
          id: string
          reward_id: string
          status: Database["public"]["Enums"]["redemption_status"]
        }
        ComputedFields: never
        Insert: {
          code: string
          company_id: string
          created_at?: string
          customer_id: string
          id?: string
          reward_id: string
          status?: Database["public"]["Enums"]["redemption_status"]
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          reward_id?: string
          status?: Database["public"]["Enums"]["redemption_status"]
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          company_id: string
          created_at: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          company_id: string
          created_at?: string
          referrer_id: string
        }
        Update: {
          code?: string
          company_id?: string
          created_at?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_codes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_codes_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          company_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          points_awarded: number
          referred_id: string
          referrer_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          points_awarded?: number
          referred_id: string
          referrer_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          points_awarded?: number
          referred_id?: string
          referrer_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          active: boolean
          company_id: string
          cost_points: number
          cost_reais: number | null
          id: string
          image_url: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          cost_points: number
          cost_reais?: number | null
          id?: string
          image_url?: string | null
          name: string
        }
        Update: {
          active?: boolean
          company_id?: string
          cost_points?: number
          cost_reais?: number | null
          id?: string
          image_url?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      satisfaction_responses: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string
          id: string
          points_awarded: number
          rating: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          customer_id: string
          id?: string
          points_awarded: number
          rating: number
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          points_awarded?: number
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "satisfaction_responses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "satisfaction_responses_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount_reais: number | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          points: number
          type: Database["public"]["Enums"]["transaction_type"]
        }
        ComputedFields: never
        Insert: {
          amount_reais?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          points: number
          type: Database["public"]["Enums"]["transaction_type"]
        }
        Update: {
          amount_reais?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          points?: number
          type?: Database["public"]["Enums"]["transaction_type"]
        }
        Relationships: [
          {
            foreignKeyName: "transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string | null
          created_at: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _apply_points: {
        Args: {
          _company: string
          _customer: string
          _points: number
          _reais: number
          _type: Database["public"]["Enums"]["transaction_type"]
        }
        Returns: number
      }
      _norm_city: { Args: { _v: string }; Returns: string }
      _notif_on: { Args: { _cat: string; _user: string }; Returns: boolean }
      _pagar_indicacao: {
        Args: { _company: string; _customer: string }
        Returns: undefined
      }
      aceitar_indicacao: { Args: { _code: string }; Returns: string }
      admin_buscar_donos: {
        Args: { _query?: string }
        Returns: {
          email: string
          full_name: string
          phone: string
          unit_count: number
          user_id: string
        }[]
      }
      admin_criar_empresa: {
        Args: {
          _monthly_fee: number
          _name: string
          _plan: string
          _slug: string
        }
        Returns: string
      }
      admin_definir_cobranca: {
        Args: { _billing_type: string; _id: string }
        Returns: undefined
      }
      admin_definir_estado: {
        Args: { _id: string; _state: string }
        Returns: undefined
      }
      admin_editar_empresa: {
        Args: {
          _active: boolean
          _address?: string
          _city: string
          _id: string
          _logo_url: string
          _monthly_fee: number
          _name: string
          _plan: string
          _slug: string
        }
        Returns: undefined
      }
      admin_excluir_empresa: { Args: { _id: string }; Returns: undefined }
      admin_vincular_dono: {
        Args: { _company_id: string; _user_id: string }
        Returns: undefined
      }
      aprovar_foto: { Args: { _submission_id: string }; Returns: number }
      ativar_premio: {
        Args: { _active: boolean; _reward_id: string }
        Returns: undefined
      }
      avisar_loja_proxima: { Args: { _company_id: string }; Returns: Json }
      buscar_cliente_por_telefone: {
        Args: { _company_id: string; _telefone: string }
        Returns: {
          full_name: string
          id: string
          instagram: string
          points_balance: number
        }[]
      }
      can_manage_reward_image: { Args: { _folder: string }; Returns: boolean }
      can_read_company_logo: { Args: { _folder: string }; Returns: boolean }
      can_read_reward_image: { Args: { _folder: string }; Returns: boolean }
      claim_push_queue: {
        Args: { _limit?: number }
        Returns: {
          action_url: string
          body: string
          id: string
          title: string
          user_id: string
        }[]
      }
      company_plan_allows: {
        Args: { _company: string; _feature: string }
        Returns: boolean
      }
      criar_premio: {
        Args: {
          _company_id: string
          _cost_points: number
          _cost_reais: number
          _name: string
        }
        Returns: string
      }
      definir_imagem_premio: {
        Args: { _reward_id: string; _url: string }
        Returns: undefined
      }
      editar_premio: {
        Args: {
          _cost_points: number
          _cost_reais: number
          _name: string
          _reward_id: string
        }
        Returns: undefined
      }
      encerrar_promocao: { Args: { _id: string }; Returns: undefined }
      entregar_resgate: { Args: { _redemption_id: string }; Returns: undefined }
      enviar_foto: {
        Args: { _company_id: string; _image_path: string }
        Returns: string
      }
      gerar_resumos_semanais: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_customer: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner_of: { Args: { _company: string }; Returns: boolean }
      is_staff_of: { Args: { _company: string }; Returns: boolean }
      lancar_compra: {
        Args: {
          _company_id: string
          _customer_id: string
          _valor_em_reais: number
        }
        Returns: number
      }
      lancar_pontos: {
        Args: {
          _company: string
          _customer: string
          _points: number
          _type: Database["public"]["Enums"]["transaction_type"]
        }
        Returns: number
      }
      lojas_parceiras: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          city: string
          id: string
          logo_url: string
          name: string
          rewards: Json
          slug: string
          state: string
        }[]
      }
      lojas_proximidade: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          is_member: boolean
          latitude: number
          longitude: number
          name: string
          radius_meters: number
        }[]
      }
      marcar_notificacoes_lidas: { Args: { _id?: string }; Returns: number }
      metricas_clube: {
        Args: { _company_id: string; _period: string }
        Returns: Json
      }
      meu_codigo_indicacao: { Args: { _company_id?: string }; Returns: string }
      participar_clube: { Args: { _company_id: string }; Returns: undefined }
      premiar_cliente: {
        Args: {
          _company_id: string
          _customer_id: string
          _points: number
          _reward_id: string
        }
        Returns: Json
      }
      promocoes_vitrine: {
        Args: Record<PropertyKey, never>
        Returns: {
          buy_qty: number
          company_id: string
          company_name: string
          description: string
          discount_type: string
          discount_value: number
          ends_at: string
          gift: string
          id: string
          kind: string
          pay_qty: number
          title: string
        }[]
      }
      publicar_promocao: { Args: { _id: string }; Returns: undefined }
      quero_promocao: { Args: { _promotion_id: string }; Returns: Json }
      recusar_foto: { Args: { _submission_id: string }; Returns: undefined }
      registrar_reativacao: {
        Args: { _company_id: string; _customer_id: string }
        Returns: undefined
      }
      remover_push_subscription: {
        Args: { _endpoint: string }
        Returns: undefined
      }
      resgatar_premio: { Args: { _reward_id: string }; Returns: string }
      responder_pesquisa: {
        Args: { _company_id: string; _rating: number }
        Returns: number
      }
      resumo_empresa: { Args: { _company_id: string }; Returns: Json }
      resumo_premium: {
        Args: { _company_id: string; _inactive_days?: number }
        Returns: Json
      }
      revisar_print: {
        Args: { _aprovar: boolean; _points?: number; _submission: string }
        Returns: undefined
      }
      salvar_configuracao_pesquisa: {
        Args: { _company_id: string; _points: number; _url: string }
        Returns: undefined
      }
      salvar_localizacao_loja: {
        Args: {
          _company_id: string
          _latitude: number
          _longitude: number
          _radius: number
        }
        Returns: undefined
      }
      salvar_pontos_acoes: {
        Args: {
          _company_id: string
          _instagram: string
          _photo: number
          _rate: number
          _referral: number
          _survey: number
          _url: string
        }
        Returns: undefined
      }
      salvar_promocao: {
        Args: {
          _buy_qty: number
          _company_id: string
          _description: string
          _discount_type: string
          _discount_value: number
          _ends_at: string
          _gift: string
          _kind: string
          _max_uses: number
          _pay_qty: number
          _per_customer_limit: number
          _publish: boolean
          _starts_at: string
          _title: string
        }
        Returns: string
      }
      salvar_push_subscription: {
        Args: { _auth: string; _endpoint: string; _p256dh: string }
        Returns: undefined
      }
      salvar_regra_pontos: {
        Args: { _company_id: string; _points_per_real: number }
        Returns: undefined
      }
      usar_codigo_promocao: {
        Args: { _code: string; _company_id: string; _customer_id: string }
        Returns: Json
      }
    }
    Enums: {
      company_plan: "basic" | "pro" | "premium"
      photo_status: "pendente" | "aprovada" | "recusada"
      redemption_status: "pendente" | "entregue" | "cancelado"
      transaction_type:
        | "compra"
        | "foto"
        | "google"
        | "indicacao"
        | "resgate"
        | "ajuste"
        | "pesquisa"
        | "premio_ranking"
      user_role: "cliente" | "funcionario" | "dono" | "admin"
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
    Enums: {
      company_plan: ["basic", "pro", "premium"],
      photo_status: ["pendente", "aprovada", "recusada"],
      redemption_status: ["pendente", "entregue", "cancelado"],
      transaction_type: [
        "compra",
        "foto",
        "google",
        "indicacao",
        "resgate",
        "ajuste",
        "pesquisa",
        "premio_ranking",
      ],
      user_role: ["cliente", "funcionario", "dono", "admin"],
    },
  },
} as const

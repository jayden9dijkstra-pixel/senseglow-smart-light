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
      ads_conversion_exports: {
        Row: {
          error: string | null
          exported_at: string
          order_number: string
          status: string
        }
        Insert: {
          error?: string | null
          exported_at?: string
          order_number: string
          status?: string
        }
        Update: {
          error?: string | null
          exported_at?: string
          order_number?: string
          status?: string
        }
        Relationships: []
      }
      ads_daily: {
        Row: {
          campaign: string
          campaign_id: string
          clicks: number
          conversion_value: number
          conversions: number
          date: string
          id: string
          impressions: number
          spend: number
          status: string | null
          synced_at: string
          updated_at: string
        }
        Insert: {
          campaign: string
          campaign_id?: string
          clicks?: number
          conversion_value?: number
          conversions?: number
          date: string
          id?: string
          impressions?: number
          spend?: number
          status?: string | null
          synced_at?: string
          updated_at?: string
        }
        Update: {
          campaign?: string
          campaign_id?: string
          clicks?: number
          conversion_value?: number
          conversions?: number
          date?: string
          id?: string
          impressions?: number
          spend?: number
          status?: string | null
          synced_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      ads_daily_stats: {
        Row: {
          campaign_id: string | null
          campaign_name: string | null
          clicks: number
          conversions: number
          cost: number
          id: string
          impressions: number
          product_handle: string | null
          product_title: string | null
          stat_date: string
          synced_at: string
        }
        Insert: {
          campaign_id?: string | null
          campaign_name?: string | null
          clicks?: number
          conversions?: number
          cost?: number
          id?: string
          impressions?: number
          product_handle?: string | null
          product_title?: string | null
          stat_date: string
          synced_at?: string
        }
        Update: {
          campaign_id?: string | null
          campaign_name?: string | null
          clicks?: number
          conversions?: number
          cost?: number
          id?: string
          impressions?: number
          product_handle?: string | null
          product_title?: string | null
          stat_date?: string
          synced_at?: string
        }
        Relationships: []
      }
      checkout_attribution: {
        Row: {
          ad_consent: string | null
          cart_token: string
          consent_at: string | null
          created_at: string
          gbraid: string | null
          gclid: string | null
          id: string
          landing_path: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          wbraid: string | null
        }
        Insert: {
          ad_consent?: string | null
          cart_token: string
          consent_at?: string | null
          created_at?: string
          gbraid?: string | null
          gclid?: string | null
          id?: string
          landing_path?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Update: {
          ad_consent?: string | null
          cart_token?: string
          consent_at?: string | null
          created_at?: string
          gbraid?: string | null
          gclid?: string | null
          id?: string
          landing_path?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Relationships: []
      }
      dashboard_settings: {
        Row: {
          id: number
          levy_tiers: Json
          other_rate: number
          tax_reserve_enabled: boolean
          tax_reserve_pct: number
          transaction_rate: number
          updated_at: string
        }
        Insert: {
          id?: number
          levy_tiers?: Json
          other_rate?: number
          tax_reserve_enabled?: boolean
          tax_reserve_pct?: number
          transaction_rate?: number
          updated_at?: string
        }
        Update: {
          id?: number
          levy_tiers?: Json
          other_rate?: number
          tax_reserve_enabled?: boolean
          tax_reserve_pct?: number
          transaction_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      order_lookups: {
        Row: {
          created_at: string
          found: boolean
          id: string
          ip: string | null
          order_number: string
        }
        Insert: {
          created_at?: string
          found?: boolean
          id?: string
          ip?: string | null
          order_number: string
        }
        Update: {
          created_at?: string
          found?: boolean
          id?: string
          ip?: string | null
          order_number?: string
        }
        Relationships: []
      }
      product_costs: {
        Row: {
          cost_excl_vat: number
          id: string
          match_pattern: string
          product: string
          updated_at: string
          variant: string
          variant_key: string
        }
        Insert: {
          cost_excl_vat: number
          id?: string
          match_pattern: string
          product: string
          updated_at?: string
          variant?: string
          variant_key: string
        }
        Update: {
          cost_excl_vat?: number
          id?: string
          match_pattern?: string
          product?: string
          updated_at?: string
          variant?: string
          variant_key?: string
        }
        Relationships: []
      }
      shop_orders: {
        Row: {
          ad_consent: string | null
          cart_token: string | null
          country_code: string | null
          currency: string
          financial_status: string | null
          gclid: string | null
          id: string
          landing_path: string | null
          line_items: Json
          order_number: string
          ordered_at: string
          shopify_order_id: number
          synced_at: string
          total: number
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          ad_consent?: string | null
          cart_token?: string | null
          country_code?: string | null
          currency?: string
          financial_status?: string | null
          gclid?: string | null
          id?: string
          landing_path?: string | null
          line_items?: Json
          order_number: string
          ordered_at: string
          shopify_order_id: number
          synced_at?: string
          total?: number
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          ad_consent?: string | null
          cart_token?: string | null
          country_code?: string | null
          currency?: string
          financial_status?: string | null
          gclid?: string | null
          id?: string
          landing_path?: string | null
          line_items?: Json
          order_number?: string
          ordered_at?: string
          shopify_order_id?: number
          synced_at?: string
          total?: number
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      site_events: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          event_type: string
          gclid: string | null
          id: string
          internal: boolean
          item_name: string | null
          locale: string | null
          path: string | null
          question_id: string | null
          referrer: string | null
          session_id: string
          value: number | null
        }
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          event_type: string
          gclid?: string | null
          id?: string
          internal?: boolean
          item_name?: string | null
          locale?: string | null
          path?: string | null
          question_id?: string | null
          referrer?: string | null
          session_id: string
          value?: number | null
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          event_type?: string
          gclid?: string | null
          id?: string
          internal?: boolean
          item_name?: string | null
          locale?: string | null
          path?: string | null
          question_id?: string | null
          referrer?: string | null
          session_id?: string
          value?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      verify_cron_token: {
        Args: { _name: string; _token: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const

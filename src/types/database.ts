export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          actor_email: string
          actor_name: string
          actor_user_id: string | null
          created_at: string
          diff: NonNullable<Json>
          entity_id: string | null
          entity_label: string
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email: string
          actor_name: string
          actor_user_id?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          entity_id?: string | null
          entity_label: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_name?: string
          actor_user_id?: string | null
          created_at?: string
          diff?: NonNullable<Json>
          entity_id?: string | null
          entity_label?: string
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      admin_profiles: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean
          phones: string[]
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          full_name: string
          id?: string
          is_active?: boolean
          phones?: string[]
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phones?: string[]
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'admin_profiles_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'admin_profiles_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
        ]
      }
      inquiries: {
        Row: {
          assigned_partner_id: string | null
          client_email: string | null
          client_name: string
          client_phone: string
          created_at: string
          id: string
          inquiry_type: string
          internal_notes: string | null
          message: string | null
          preferred_visit_at: string | null
          property_id: string | null
          sla_escalated_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_partner_id?: string | null
          client_email?: string | null
          client_name: string
          client_phone: string
          created_at?: string
          id?: string
          inquiry_type: string
          internal_notes?: string | null
          message?: string | null
          preferred_visit_at?: string | null
          property_id?: string | null
          sla_escalated_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_partner_id?: string | null
          client_email?: string | null
          client_name?: string
          client_phone?: string
          created_at?: string
          id?: string
          inquiry_type?: string
          internal_notes?: string | null
          message?: string | null
          preferred_visit_at?: string | null
          property_id?: string | null
          sla_escalated_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'inquiries_assigned_partner_id_fkey'
            columns: ['assigned_partner_id']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'inquiries_assigned_partner_id_fkey'
            columns: ['assigned_partner_id']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'inquiries_property_id_fkey'
            columns: ['property_id']
            isOneToOne: false
            referencedRelation: 'properties'
            referencedColumns: ['id']
          },
        ]
      }
      properties: {
        Row: {
          address: string
          amenities: string[]
          area_sqft: number
          assigned_partner_id: string | null
          bathrooms: number | null
          bedrooms: number | null
          category: string
          created_at: string
          created_by: string | null
          description: string
          facing: string | null
          floor_number: number | null
          id: string
          is_stale_flagged: boolean
          price_inr: number
          sector_location: string
          slug: string
          status: string
          three_d_config: NonNullable<Json>
          title: string
          total_floors: number | null
          transaction_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          amenities?: string[]
          area_sqft: number
          assigned_partner_id?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          category: string
          created_at?: string
          created_by?: string | null
          description?: string
          facing?: string | null
          floor_number?: number | null
          id?: string
          is_stale_flagged?: boolean
          price_inr: number
          sector_location: string
          slug: string
          status?: string
          three_d_config?: NonNullable<Json>
          title: string
          total_floors?: number | null
          transaction_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string
          amenities?: string[]
          area_sqft?: number
          assigned_partner_id?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          facing?: string | null
          floor_number?: number | null
          id?: string
          is_stale_flagged?: boolean
          price_inr?: number
          sector_location?: string
          slug?: string
          status?: string
          three_d_config?: NonNullable<Json>
          title?: string
          total_floors?: number | null
          transaction_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'properties_assigned_partner_id_fkey'
            columns: ['assigned_partner_id']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'properties_assigned_partner_id_fkey'
            columns: ['assigned_partner_id']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'properties_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'properties_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'properties_updated_by_fkey'
            columns: ['updated_by']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'properties_updated_by_fkey'
            columns: ['updated_by']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
        ]
      }
      property_alerts: {
        Row: {
          category: string | null
          client_email: string
          client_name: string
          client_phone: string | null
          created_at: string
          id: string
          is_active: boolean
          max_price_inr: number | null
          min_bedrooms: number | null
          sector_location: string | null
          transaction_type: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          client_email: string
          client_name: string
          client_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_price_inr?: number | null
          min_bedrooms?: number | null
          sector_location?: string | null
          transaction_type?: string | null
        }
        Update: {
          category?: string | null
          client_email?: string
          client_name?: string
          client_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          max_price_inr?: number | null
          min_bedrooms?: number | null
          sector_location?: string | null
          transaction_type?: string | null
        }
        Relationships: []
      }
      property_media: {
        Row: {
          caption: string | null
          cloudinary_public_id: string
          created_at: string
          id: string
          is_cover: boolean
          media_type: string
          property_id: string
          secure_url: string
          sort_order: number
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          cloudinary_public_id: string
          created_at?: string
          id?: string
          is_cover?: boolean
          media_type: string
          property_id: string
          secure_url: string
          sort_order?: number
          uploaded_by?: string | null
        }
        Update: {
          caption?: string | null
          cloudinary_public_id?: string
          created_at?: string
          id?: string
          is_cover?: boolean
          media_type?: string
          property_id?: string
          secure_url?: string
          sort_order?: number
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'property_media_property_id_fkey'
            columns: ['property_id']
            isOneToOne: false
            referencedRelation: 'properties'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'property_media_uploaded_by_fkey'
            columns: ['uploaded_by']
            isOneToOne: false
            referencedRelation: 'admin_profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'property_media_uploaded_by_fkey'
            columns: ['uploaded_by']
            isOneToOne: false
            referencedRelation: 'public_partner_contacts'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      public_partner_contacts: {
        Row: {
          email: string
          full_name: string
          id: string
          phones: string[]
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          full_name?: string | null
          id?: string | null
          phones?: string[] | null
        }
        Update: {
          email?: string | null
          full_name?: string | null
          id?: string | null
          phones?: string[] | null
        }
        Relationships: []
      }
    }
    Functions: {
      current_admin_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_free_tier_health: {
        Args: Record<PropertyKey, never>
        Returns: {
          admin_audit_logs_count: number
          admin_profiles_count: number
          db_size_bytes: number
          inquiries_count: number
          properties_count: number
          property_alerts_count: number
          property_media_count: number
        }[]
      }
      is_active_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

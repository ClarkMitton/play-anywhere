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
      app_settings: {
        Row: {
          ai_enabled: boolean
          creates_per_day: number
          id: boolean
          keep_days: number
          last_housekeeping: Json | null
          last_housekeeping_at: string | null
          max_live_sessions: number
          max_participants: number
          max_responses_per_session: number
          tablet_join_enabled: boolean
          tablet_realtime_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          ai_enabled?: boolean
          creates_per_day?: number
          id?: boolean
          keep_days?: number
          last_housekeeping?: Json | null
          last_housekeeping_at?: string | null
          max_live_sessions?: number
          max_participants?: number
          max_responses_per_session?: number
          tablet_join_enabled?: boolean
          tablet_realtime_enabled?: boolean
        }
        Update: {
          ai_enabled?: boolean
          creates_per_day?: number
          id?: boolean
          keep_days?: number
          last_housekeeping?: Json | null
          last_housekeeping_at?: string | null
          max_live_sessions?: number
          max_participants?: number
          max_responses_per_session?: number
          tablet_join_enabled?: boolean
          tablet_realtime_enabled?: boolean
        }
        Relationships: []
      }
      blocked_words: {
        Row: {
          created_at: string
          inside: boolean
          word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          inside?: boolean
          word: string
        }
        Update: {
          created_at?: string
          inside?: boolean
          word?: string
        }
        Relationships: []
      }
      card_viewers: {
        Row: {
          created_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_viewers_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      code_guesses: {
        Row: {
          at: string
          id: number
          who: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: number
          who: string
        }
        Update: {
          at?: string
          id?: number
          who?: string
        }
        Relationships: []
      }
      file_runners: {
        Row: {
          created_at: string
          lesson_id: string
          runner_name: string | null
          ticket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lesson_id: string
          runner_name?: string | null
          ticket: string
          user_id: string
        }
        Update: {
          created_at?: string
          lesson_id?: string
          runner_name?: string | null
          ticket?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_runners_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_runners_ticket_fkey"
            columns: ["ticket"]
            isOneToOne: false
            referencedRelation: "lesson_files"
            referencedColumns: ["ticket"]
          },
        ]
      }
      lesson_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_files: {
        Row: {
          created_at: string
          created_by: string | null
          for_featured: boolean
          last_opened_at: string | null
          lesson_id: string
          opened_count: number
          stopped: boolean
          ticket: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          for_featured?: boolean
          last_opened_at?: string | null
          lesson_id: string
          opened_count?: number
          stopped?: boolean
          ticket?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          for_featured?: boolean
          last_opened_at?: string | null
          lesson_id?: string
          opened_count?: number
          stopped?: boolean
          ticket?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_files_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          ai_generated: boolean
          ai_notes: Json | null
          archived: boolean
          category: string | null
          created_at: string
          created_by: string | null
          delivery: string
          description: string | null
          estimated_duration_mins: number
          featured: boolean
          generated_at: string | null
          id: string
          level: string | null
          ms_form_title: string | null
          ms_form_url: string | null
          printed_resources: NonNullable<Json>
          published: boolean
          resource_bucket: NonNullable<Json>
          slots: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean
          ai_notes?: Json | null
          archived?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          delivery?: string
          description?: string | null
          estimated_duration_mins?: number
          featured?: boolean
          generated_at?: string | null
          id?: string
          level?: string | null
          ms_form_title?: string | null
          ms_form_url?: string | null
          printed_resources?: NonNullable<Json>
          published?: boolean
          resource_bucket?: NonNullable<Json>
          slots?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          ai_generated?: boolean
          ai_notes?: Json | null
          archived?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          delivery?: string
          description?: string | null
          estimated_duration_mins?: number
          featured?: boolean
          generated_at?: string | null
          id?: string
          level?: string | null
          ms_form_title?: string | null
          ms_form_url?: string | null
          printed_resources?: NonNullable<Json>
          published?: boolean
          resource_bucket?: NonNullable<Json>
          slots?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      moderation_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          participant_id: string | null
          session_id: string
          text: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          participant_id?: string | null
          session_id: string
          text?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          participant_id?: string | null
          session_id?: string
          text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moderation_events_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      participants: {
        Row: {
          device_id: string
          device_label: string | null
          icon: string
          id: string
          join_no: number
          joined_at: string
          last_seen_at: string
          lobby: NonNullable<Json>
          lobby_at: string | null
          lobby_taps: number
          name: string
          pair_no: number
          pair_role: string
          removed: boolean
          secret: string
          session_id: string
          team: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          device_label?: string | null
          icon: string
          id?: string
          join_no: number
          joined_at?: string
          last_seen_at?: string
          lobby?: NonNullable<Json>
          lobby_at?: string | null
          lobby_taps?: number
          name: string
          pair_no: number
          pair_role: string
          removed?: boolean
          secret?: string
          session_id: string
          team: string
        }
        Update: {
          device_id?: string
          device_label?: string | null
          icon?: string
          id?: string
          join_no?: number
          joined_at?: string
          last_seen_at?: string
          lobby?: NonNullable<Json>
          lobby_at?: string | null
          lobby_taps?: number
          name?: string
          pair_no?: number
          pair_role?: string
          removed?: boolean
          secret?: string
          session_id?: string
          team?: string
        }
        Relationships: [
          {
            foreignKeyName: "participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          display_name: string | null
          email: string
          id: string
          must_change_password: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_name?: string | null
          email: string
          id: string
          must_change_password?: boolean
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          must_change_password?: boolean
        }
        Relationships: []
      }
      responses: {
        Row: {
          created_at: string
          hidden: boolean
          id: string
          participant_id: string | null
          response_data: NonNullable<Json>
          response_type: string
          screen_role: string
          session_id: string | null
          slot_id: string | null
          team: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hidden?: boolean
          id?: string
          participant_id?: string | null
          response_data?: NonNullable<Json>
          response_type: string
          screen_role: string
          session_id?: string | null
          slot_id?: string | null
          team?: string | null
        }
        Update: {
          created_at?: string
          hidden?: boolean
          id?: string
          participant_id?: string | null
          response_data?: NonNullable<Json>
          response_type?: string
          screen_role?: string
          session_id?: string | null
          slot_id?: string | null
          team?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "responses_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "slots"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: []
      }
      session_heartbeats: {
        Row: {
          host_seen_at: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          host_seen_at?: string
          session_id: string
        }
        Update: {
          host_seen_at?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_heartbeats_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_join: {
        Row: {
          class_code: string
          created_at: string
          locked: boolean
          names_mode: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          class_code: string
          created_at?: string
          locked?: boolean
          names_mode?: string
          session_id: string
        }
        Update: {
          class_code?: string
          created_at?: string
          locked?: boolean
          names_mode?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_join_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      session_plans: {
        Row: {
          plan: NonNullable<Json>
          session_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          plan?: NonNullable<Json>
          session_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          plan?: NonNullable<Json>
          session_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "session_plans_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          cleared_at: string | null
          course_code: string | null
          created_at: string
          current_slot_index: number
          department: string | null
          ended_at: string | null
          host_code: string
          id: string
          kind: string
          lesson_id: string | null
          mode: string
          one_screen_mode: boolean
          owner_id: string | null
          rev: number
          room_id: string | null
          screen1_code: string
          screen1_code_was: string | null
          screen1_connected: boolean
          screen2_code: string
          screen2_code_was: string | null
          screen2_connected: boolean
          state: NonNullable<Json>
          status: string
          summary: Json | null
        }
        ComputedFields: never
        Insert: {
          cleared_at?: string | null
          course_code?: string | null
          created_at?: string
          current_slot_index?: number
          department?: string | null
          ended_at?: string | null
          host_code: string
          id?: string
          kind?: string
          lesson_id?: string | null
          mode?: string
          one_screen_mode?: boolean
          owner_id?: string | null
          rev?: number
          room_id?: string | null
          screen1_code: string
          screen1_code_was?: string | null
          screen1_connected?: boolean
          screen2_code: string
          screen2_code_was?: string | null
          screen2_connected?: boolean
          state?: NonNullable<Json>
          status?: string
          summary?: Json | null
        }
        Update: {
          cleared_at?: string | null
          course_code?: string | null
          created_at?: string
          current_slot_index?: number
          department?: string | null
          ended_at?: string | null
          host_code?: string
          id?: string
          kind?: string
          lesson_id?: string | null
          mode?: string
          one_screen_mode?: boolean
          owner_id?: string | null
          rev?: number
          room_id?: string | null
          screen1_code?: string
          screen1_code_was?: string | null
          screen1_connected?: boolean
          screen2_code?: string
          screen2_code_was?: string | null
          screen2_connected?: boolean
          state?: NonNullable<Json>
          status?: string
          summary?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      slots: {
        Row: {
          created_at: string
          duration_mins: number
          end_behaviour: string
          host_content: NonNullable<Json>
          id: string
          lead_phase: string | null
          lesson_id: string | null
          name: string | null
          order_index: number
          pause_before_advance: boolean
          screen_delay_secs: number
          screen1_content: NonNullable<Json>
          screen2_content: NonNullable<Json>
          session_id: string | null
          tablet_grouping: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_mins?: number
          end_behaviour?: string
          host_content?: NonNullable<Json>
          id?: string
          lead_phase?: string | null
          lesson_id?: string | null
          name?: string | null
          order_index: number
          pause_before_advance?: boolean
          screen_delay_secs?: number
          screen1_content?: NonNullable<Json>
          screen2_content?: NonNullable<Json>
          session_id?: string | null
          tablet_grouping?: string
        }
        Update: {
          created_at?: string
          duration_mins?: number
          end_behaviour?: string
          host_content?: NonNullable<Json>
          id?: string
          lead_phase?: string | null
          lesson_id?: string | null
          name?: string | null
          order_index?: number
          pause_before_advance?: boolean
          screen_delay_secs?: number
          screen1_content?: NonNullable<Json>
          screen2_content?: NonNullable<Json>
          session_id?: string | null
          tablet_grouping?: string
        }
        Relationships: [
          {
            foreignKeyName: "slots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          ip: string | null
          meta: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      can_drive_session: { Args: { p_session_id: string }; Returns: boolean }
      can_run_lesson: { Args: { p_lesson_id: string }; Returns: boolean }
      card_open: { Args: { p_lesson: string }; Returns: Json }
      clean_typed_name: { Args: { p_name: string }; Returns: string }
      code_taken: { Args: { p_code: string }; Returns: boolean }
      confidence_scale_max: { Args: { c: Json }; Returns: number }
      control_end_session: { Args: { p_session: string }; Returns: undefined }
      control_room: { Args: Record<PropertyKey, never>; Returns: Json }
      create_session: {
        Args: {
          p_kind?: string
          p_lesson_id: string
          p_mode?: string
          p_room_id?: string
        }
        Returns: {
          class_code: string
          id: string
          screen1_code: string
          screen2_code: string
        }[]
      }
      end_if_host_gone: { Args: { p_session_id: string }; Returns: number }
      featured_open: {
        Args: { p_lesson: string; p_name?: string }
        Returns: Json
      }
      guess_source: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      hide_response: {
        Args: { p_hidden?: boolean; p_id: string }
        Returns: undefined
      }
      host_heartbeat: { Args: { p_session: string }; Returns: undefined }
      housekeeping_finish: {
        Args: { p_clear: string[]; p_remove: string[]; p_report: Json }
        Returns: undefined
      }
      housekeeping_prepare: { Args: { p_limit?: number }; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_card_viewer: { Args: { p_lesson_id: string }; Returns: boolean }
      is_file_runner: { Args: { p_lesson_id: string }; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      join_session: {
        Args: { p_code: string; p_device: string; p_label?: string }
        Returns: Json
      }
      lesson_file_make: { Args: { p_lesson: string }; Returns: string }
      lesson_file_open: {
        Args: { p_name?: string; p_ticket: string }
        Returns: Json
      }
      lesson_file_stop: { Args: { p_lesson: string }; Returns: number }
      library_run_counts: {
        Args: { p_since: string }
        Returns: {
          lesson_id: string
          runs: number
        }[]
      }
      lock_session: {
        Args: { p_locked: boolean; p_session: string }
        Returns: undefined
      }
      my_account: { Args: Record<PropertyKey, never>; Returns: Json }
      new_join_code: { Args: Record<PropertyKey, never>; Returns: string }
      new_screen_code: { Args: Record<PropertyKey, never>; Returns: string }
      note_wrong_guess: { Args: Record<PropertyKey, never>; Returns: undefined }
      owns_draft_lesson: { Args: { p_lesson_id: string }; Returns: boolean }
      password_changed: { Args: Record<PropertyKey, never>; Returns: undefined }
      pick_name: {
        Args: { p_session: string }
        Returns: {
          icon: string
          name: string
        }[]
      }
      play_rev: {
        Args: { p_session_id: string }
        Returns: {
          rev: number
          status: string
        }[]
      }
      play_state: { Args: { p_secret: string }; Returns: Json }
      remove_participant: { Args: { p_id: string }; Returns: undefined }
      rename_participant: {
        Args: { p_name: string; p_secret: string }
        Returns: Json
      }
      reset_lobby_scores: { Args: { p_session: string }; Returns: undefined }
      reset_participant_name: { Args: { p_id: string }; Returns: string }
      resolve_code: { Args: { p_code: string }; Returns: Json }
      runner_name_for: { Args: { p_user: string }; Returns: string }
      save_session_plan: {
        Args: { p_plan: Json; p_session: string }
        Returns: number
      }
      screen_connect: {
        Args: { p_code: string; p_role: string }
        Returns: {
          id: string
          one_screen_mode: boolean
          status: string
        }[]
      }
      screen_join: { Args: { p_code: string; p_role?: string }; Returns: Json }
      send_lobby: { Args: { p_patch: Json; p_secret: string }; Returns: string }
      send_lobby_taps: {
        Args: { p_secret: string; p_total: number }
        Returns: number
      }
      session_summary: { Args: { p_id: string }; Returns: Json }
      session_summary_extra: { Args: { p_id: string }; Returns: Json }
      set_names_mode: {
        Args: { p_mode: string; p_session: string }
        Returns: undefined
      }
      set_session_course: {
        Args: { p_course_code: string; p_department: string; p_session: string }
        Returns: undefined
      }
      submit_response: {
        Args: {
          p_data: Json
          p_role?: string
          p_secret: string
          p_slot_id?: string
          p_type: string
        }
        Returns: string
      }
      text_is_blocked: { Args: { p_text: string }; Returns: boolean }
      too_many_guesses: { Args: Record<PropertyKey, never>; Returns: boolean }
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

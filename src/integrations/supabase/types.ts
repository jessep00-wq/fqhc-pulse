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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      account_health_snapshots: {
        Row: {
          active_pdsa_count: number
          champion_user_id: string | null
          created_at: string
          first_pdsa_done: boolean
          health_status: string
          id: string
          last_export_at: string | null
          onboarding_complete: boolean
          organization_id: string
          period: string
          risk_flag: string | null
          weekly_active_users: number
        }
        ComputedFields: never
        Insert: {
          active_pdsa_count?: number
          champion_user_id?: string | null
          created_at?: string
          first_pdsa_done?: boolean
          health_status?: string
          id?: string
          last_export_at?: string | null
          onboarding_complete?: boolean
          organization_id: string
          period?: string
          risk_flag?: string | null
          weekly_active_users?: number
        }
        Update: {
          active_pdsa_count?: number
          champion_user_id?: string | null
          created_at?: string
          first_pdsa_done?: boolean
          health_status?: string
          id?: string
          last_export_at?: string | null
          onboarding_complete?: boolean
          organization_id?: string
          period?: string
          risk_flag?: string | null
          weekly_active_users?: number
        }
        Relationships: []
      }
      activity_log: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          text: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          text: string
          type?: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          text?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_audit_log: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          new_value: Json | null
          organization_id: string
          previous_value: Json | null
          safety_event_type: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          new_value?: Json | null
          organization_id: string
          previous_value?: Json | null
          safety_event_type?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          new_value?: Json | null
          organization_id?: string
          previous_value?: Json | null
          safety_event_type?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_audit_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_executive_summaries: {
        Row: {
          ai_run_id: string | null
          created_at: string
          evidence_state: string
          generated_by: string | null
          highlights: string[]
          id: string
          organization_id: string
          period_end: string | null
          period_start: string | null
          risks: string[]
          source_references: NonNullable<Json>
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_run_id?: string | null
          created_at?: string
          evidence_state?: string
          generated_by?: string | null
          highlights?: string[]
          id?: string
          organization_id: string
          period_end?: string | null
          period_start?: string | null
          risks?: string[]
          source_references?: NonNullable<Json>
          summary: string
          updated_at?: string
        }
        Update: {
          ai_run_id?: string | null
          created_at?: string
          evidence_state?: string
          generated_by?: string | null
          highlights?: string[]
          id?: string
          organization_id?: string
          period_end?: string | null
          period_start?: string | null
          risks?: string[]
          source_references?: NonNullable<Json>
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_executive_summaries_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "ai_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_executive_summaries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_feedback: {
        Row: {
          ai_run_id: string | null
          comments: string | null
          created_at: string
          feedback_type: string | null
          finding_id: string | null
          id: string
          organization_id: string
          rating: string | null
          recommendation_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_run_id?: string | null
          comments?: string | null
          created_at?: string
          feedback_type?: string | null
          finding_id?: string | null
          id?: string
          organization_id: string
          rating?: string | null
          recommendation_id?: string | null
          user_id: string
        }
        Update: {
          ai_run_id?: string | null
          comments?: string | null
          created_at?: string
          feedback_type?: string | null
          finding_id?: string | null
          id?: string
          organization_id?: string
          rating?: string | null
          recommendation_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_feedback_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "ai_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_feedback_finding_id_fkey"
            columns: ["finding_id"]
            isOneToOne: false
            referencedRelation: "ai_findings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_feedback_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_feedback_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "ai_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_findings: {
        Row: {
          affected_field: string | null
          ai_run_id: string | null
          created_at: string
          detection_rule: string | null
          dismissal_reason: string | null
          entity_id: string
          entity_type: string
          entity_version: number | null
          evidence_state: string
          explanation: string | null
          finding_type: string
          id: string
          organization_id: string
          recommended_action: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source_references: NonNullable<Json>
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_field?: string | null
          ai_run_id?: string | null
          created_at?: string
          detection_rule?: string | null
          dismissal_reason?: string | null
          entity_id: string
          entity_type?: string
          entity_version?: number | null
          evidence_state?: string
          explanation?: string | null
          finding_type: string
          id?: string
          organization_id: string
          recommended_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source_references?: NonNullable<Json>
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          affected_field?: string | null
          ai_run_id?: string | null
          created_at?: string
          detection_rule?: string | null
          dismissal_reason?: string | null
          entity_id?: string
          entity_type?: string
          entity_version?: number | null
          evidence_state?: string
          explanation?: string | null
          finding_type?: string
          id?: string
          organization_id?: string
          recommended_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source_references?: NonNullable<Json>
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_findings_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "ai_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_findings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_incidents: {
        Row: {
          ai_tool_id: string | null
          corrective_action: string | null
          created_at: string
          description: string
          id: string
          incident_type: string
          occurred_at: string
          organization_id: string
          patient_impact: boolean
          patient_impact_detail: string | null
          qi_committee_reviewed: boolean
          qi_review_date: string | null
          reported_by: string | null
          resolution_status: string
          resolved_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_tool_id?: string | null
          corrective_action?: string | null
          created_at?: string
          description: string
          id?: string
          incident_type?: string
          occurred_at?: string
          organization_id: string
          patient_impact?: boolean
          patient_impact_detail?: string | null
          qi_committee_reviewed?: boolean
          qi_review_date?: string | null
          reported_by?: string | null
          resolution_status?: string
          resolved_at?: string | null
          updated_at?: string
        }
        Update: {
          ai_tool_id?: string | null
          corrective_action?: string | null
          created_at?: string
          description?: string
          id?: string
          incident_type?: string
          occurred_at?: string
          organization_id?: string
          patient_impact?: boolean
          patient_impact_detail?: string | null
          qi_committee_reviewed?: boolean
          qi_review_date?: string | null
          reported_by?: string | null
          resolution_status?: string
          resolved_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_org_limits: {
        Row: {
          created_at: string
          daily_run_cap: number
          hard_cap: boolean
          id: string
          organization_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_run_cap?: number
          hard_cap?: boolean
          id?: string
          organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          daily_run_cap?: number
          hard_cap?: boolean
          id?: string
          organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_org_limits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_policies: {
        Row: {
          activated_at: string | null
          board_chair_approved_at: string | null
          board_chair_approved_by: string | null
          body_md: string
          ceo_approved_at: string | null
          ceo_approved_by: string | null
          cmo_approved_at: string | null
          cmo_approved_by: string | null
          created_at: string
          id: string
          next_review_date: string | null
          organization_id: string
          status: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          board_chair_approved_at?: string | null
          board_chair_approved_by?: string | null
          body_md?: string
          ceo_approved_at?: string | null
          ceo_approved_by?: string | null
          cmo_approved_at?: string | null
          cmo_approved_by?: string | null
          created_at?: string
          id?: string
          next_review_date?: string | null
          organization_id: string
          status?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Update: {
          activated_at?: string | null
          board_chair_approved_at?: string | null
          board_chair_approved_by?: string | null
          body_md?: string
          ceo_approved_at?: string | null
          ceo_approved_by?: string | null
          cmo_approved_at?: string | null
          cmo_approved_by?: string | null
          created_at?: string
          id?: string
          next_review_date?: string | null
          organization_id?: string
          status?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      ai_prompt_versions: {
        Row: {
          created_at: string
          created_by: string | null
          flag_key: string
          id: string
          is_active: boolean
          model_name: string | null
          model_provider: string | null
          prompt_text: string
          system_text: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          flag_key: string
          id?: string
          is_active?: boolean
          model_name?: string | null
          model_provider?: string | null
          prompt_text: string
          system_text?: string | null
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          flag_key?: string
          id?: string
          is_active?: boolean
          model_name?: string | null
          model_provider?: string | null
          prompt_text?: string
          system_text?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      ai_recommendations: {
        Row: {
          ai_run_id: string | null
          created_at: string
          created_pdsa_id: string | null
          evidence_state: string
          id: string
          implementation_risks: string | null
          organization_id: string
          proposed_balancing_measure: string | null
          proposed_duration: string | null
          proposed_evidence: string | null
          proposed_owner_role: string | null
          proposed_process_measure: string | null
          rationale: string | null
          recommendation_type: string
          related_finding_id: string | null
          related_signal_id: string | null
          selected_at: string | null
          selected_by: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_run_id?: string | null
          created_at?: string
          created_pdsa_id?: string | null
          evidence_state?: string
          id?: string
          implementation_risks?: string | null
          organization_id: string
          proposed_balancing_measure?: string | null
          proposed_duration?: string | null
          proposed_evidence?: string | null
          proposed_owner_role?: string | null
          proposed_process_measure?: string | null
          rationale?: string | null
          recommendation_type?: string
          related_finding_id?: string | null
          related_signal_id?: string | null
          selected_at?: string | null
          selected_by?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          ai_run_id?: string | null
          created_at?: string
          created_pdsa_id?: string | null
          evidence_state?: string
          id?: string
          implementation_risks?: string | null
          organization_id?: string
          proposed_balancing_measure?: string | null
          proposed_duration?: string | null
          proposed_evidence?: string | null
          proposed_owner_role?: string | null
          proposed_process_measure?: string | null
          rationale?: string | null
          recommendation_type?: string
          related_finding_id?: string | null
          related_signal_id?: string | null
          selected_at?: string | null
          selected_by?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_recommendations_ai_run_id_fkey"
            columns: ["ai_run_id"]
            isOneToOne: false
            referencedRelation: "ai_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_created_pdsa_id_fkey"
            columns: ["created_pdsa_id"]
            isOneToOne: false
            referencedRelation: "pdsa_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_recommendations_related_finding_id_fkey"
            columns: ["related_finding_id"]
            isOneToOne: false
            referencedRelation: "ai_findings"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_review_events: {
        Row: {
          action_taken: string
          ai_tool_id: string | null
          created_at: string
          id: string
          notes: string | null
          organization_id: string
          output_category: string
          output_summary: string | null
          patient_reference: string | null
          reviewed_at: string
          reviewer_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string
          ai_tool_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          organization_id: string
          output_category?: string
          output_summary?: string | null
          patient_reference?: string | null
          reviewed_at?: string
          reviewer_user_id?: string | null
        }
        Update: {
          action_taken?: string
          ai_tool_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          organization_id?: string
          output_category?: string
          output_summary?: string | null
          patient_reference?: string | null
          reviewed_at?: string
          reviewer_user_id?: string | null
        }
        Relationships: []
      }
      ai_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          error_code: string | null
          estimated_cost: number | null
          feature_type: string
          id: string
          input_hash: string | null
          latency_ms: number | null
          model_name: string | null
          model_provider: string | null
          model_version: string | null
          organization_id: string
          prompt_version: string | null
          site_id: string | null
          started_at: string
          status: string
          token_usage: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          estimated_cost?: number | null
          feature_type: string
          id?: string
          input_hash?: string | null
          latency_ms?: number | null
          model_name?: string | null
          model_provider?: string | null
          model_version?: string | null
          organization_id: string
          prompt_version?: string | null
          site_id?: string | null
          started_at?: string
          status?: string
          token_usage?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          error_code?: string | null
          estimated_cost?: number | null
          feature_type?: string
          id?: string
          input_hash?: string | null
          latency_ms?: number | null
          model_name?: string | null
          model_provider?: string | null
          model_version?: string | null
          organization_id?: string
          prompt_version?: string | null
          site_id?: string | null
          started_at?: string
          status?: string
          token_usage?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_runs_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_source_documents: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          content_hash: string | null
          created_at: string
          effective_date: string | null
          expiration_date: string | null
          id: string
          issuing_authority: string | null
          organization_id: string | null
          source_type: string
          status: string
          storage_reference: string | null
          title: string
          updated_at: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          content_hash?: string | null
          created_at?: string
          effective_date?: string | null
          expiration_date?: string | null
          id?: string
          issuing_authority?: string | null
          organization_id?: string | null
          source_type: string
          status?: string
          storage_reference?: string | null
          title: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          content_hash?: string | null
          created_at?: string
          effective_date?: string | null
          expiration_date?: string | null
          id?: string
          issuing_authority?: string | null
          organization_id?: string | null
          source_type?: string
          status?: string
          storage_reference?: string | null
          title?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_source_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tools: {
        Row: {
          ai_category: string
          created_at: string
          data_accessed: string[]
          date_adopted: string | null
          handles_phi: boolean
          id: string
          internal_owner_user_id: string | null
          is_shadow_ai: boolean
          name: string
          notes: string | null
          organization_id: string
          patient_impact: string
          purpose: string | null
          reported_by: string | null
          risk_tier: number
          status: string
          updated_at: string
          user_role: string | null
          vendor: string | null
          vendor_agreement_status: string
          workflow_location: string | null
        }
        ComputedFields: never
        Insert: {
          ai_category?: string
          created_at?: string
          data_accessed?: string[]
          date_adopted?: string | null
          handles_phi?: boolean
          id?: string
          internal_owner_user_id?: string | null
          is_shadow_ai?: boolean
          name: string
          notes?: string | null
          organization_id: string
          patient_impact?: string
          purpose?: string | null
          reported_by?: string | null
          risk_tier?: number
          status?: string
          updated_at?: string
          user_role?: string | null
          vendor?: string | null
          vendor_agreement_status?: string
          workflow_location?: string | null
        }
        Update: {
          ai_category?: string
          created_at?: string
          data_accessed?: string[]
          date_adopted?: string | null
          handles_phi?: boolean
          id?: string
          internal_owner_user_id?: string | null
          is_shadow_ai?: boolean
          name?: string
          notes?: string | null
          organization_id?: string
          patient_impact?: string
          purpose?: string | null
          reported_by?: string | null
          risk_tier?: number
          status?: string
          updated_at?: string
          user_role?: string | null
          vendor?: string | null
          vendor_agreement_status?: string
          workflow_location?: string | null
        }
        Relationships: []
      }
      ai_vendor_reviews: {
        Row: {
          ai_tool_id: string
          audit_rights: string | null
          baa_file_path: string | null
          baa_signed: boolean
          created_at: string
          data_retention_terms: string | null
          id: string
          indemnification: string | null
          known_limitations: string | null
          model_update_notification: string | null
          next_review_date: string | null
          organization_id: string
          review_date: string
          reviewer_user_id: string | null
          signed_agreement_path: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_tool_id: string
          audit_rights?: string | null
          baa_file_path?: string | null
          baa_signed?: boolean
          created_at?: string
          data_retention_terms?: string | null
          id?: string
          indemnification?: string | null
          known_limitations?: string | null
          model_update_notification?: string | null
          next_review_date?: string | null
          organization_id: string
          review_date?: string
          reviewer_user_id?: string | null
          signed_agreement_path?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ai_tool_id?: string
          audit_rights?: string | null
          baa_file_path?: string | null
          baa_signed?: boolean
          created_at?: string
          data_retention_terms?: string | null
          id?: string
          indemnification?: string | null
          known_limitations?: string | null
          model_update_notification?: string | null
          next_review_date?: string | null
          organization_id?: string
          review_date?: string
          reviewer_user_id?: string | null
          signed_agreement_path?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      barrier_cycles: {
        Row: {
          barrier_id: string
          created_at: string
          cycle_id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          barrier_id: string
          created_at?: string
          cycle_id: string
          organization_id: string
        }
        Update: {
          barrier_id?: string
          created_at?: string
          cycle_id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "barrier_cycles_barrier_id_fkey"
            columns: ["barrier_id"]
            isOneToOne: false
            referencedRelation: "barriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barrier_cycles_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "pdsa_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barrier_cycles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      barrier_decisions: {
        Row: {
          accepted_at: string | null
          action_due_date: string | null
          action_owner_user_id: string | null
          already_tried: string | null
          backup_user_id: string | null
          barrier_id: string
          created_at: string
          created_by: string | null
          decider_user_id: string
          decision_made: string | null
          decision_needed: string
          due_date: string
          id: string
          organization_id: string
          redirect_note: string | null
          redirected_to_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          action_due_date?: string | null
          action_owner_user_id?: string | null
          already_tried?: string | null
          backup_user_id?: string | null
          barrier_id: string
          created_at?: string
          created_by?: string | null
          decider_user_id: string
          decision_made?: string | null
          decision_needed: string
          due_date?: string
          id?: string
          organization_id: string
          redirect_note?: string | null
          redirected_to_user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          action_due_date?: string | null
          action_owner_user_id?: string | null
          already_tried?: string | null
          backup_user_id?: string | null
          barrier_id?: string
          created_at?: string
          created_by?: string | null
          decider_user_id?: string
          decision_made?: string | null
          decision_needed?: string
          due_date?: string
          id?: string
          organization_id?: string
          redirect_note?: string | null
          redirected_to_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "barrier_decisions_barrier_id_fkey"
            columns: ["barrier_id"]
            isOneToOne: false
            referencedRelation: "barriers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barrier_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      barriers: {
        Row: {
          affected_measure_id: string | null
          affected_site_id: string | null
          category: string | null
          change_made: string | null
          closed_reason: string | null
          created_at: string
          description: string | null
          detected_by: string | null
          est_patients: number | null
          first_seen: string
          id: string
          organization_id: string
          owner_role: string | null
          owner_user_id: string | null
          period: string | null
          reasons: string[]
          related_pdsa_ids: string[] | null
          status: string
          symptom: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_measure_id?: string | null
          affected_site_id?: string | null
          category?: string | null
          change_made?: string | null
          closed_reason?: string | null
          created_at?: string
          description?: string | null
          detected_by?: string | null
          est_patients?: number | null
          first_seen?: string
          id?: string
          organization_id: string
          owner_role?: string | null
          owner_user_id?: string | null
          period?: string | null
          reasons?: string[]
          related_pdsa_ids?: string[] | null
          status?: string
          symptom?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          affected_measure_id?: string | null
          affected_site_id?: string | null
          category?: string | null
          change_made?: string | null
          closed_reason?: string | null
          created_at?: string
          description?: string | null
          detected_by?: string | null
          est_patients?: number | null
          first_seen?: string
          id?: string
          organization_id?: string
          owner_role?: string | null
          owner_user_id?: string | null
          period?: string | null
          reasons?: string[]
          related_pdsa_ids?: string[] | null
          status?: string
          symptom?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "barriers_affected_site_id_fkey"
            columns: ["affected_site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barriers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      change_ideas: {
        Row: {
          created_at: string
          id: string
          measure_code: string | null
          reason: string
          sort_order: number
          template_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measure_code?: string | null
          reason: string
          sort_order?: number
          template_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          measure_code?: string | null
          reason?: string
          sort_order?: number
          template_id?: string | null
          title?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          admin_email_status: string | null
          confirmation_email_status: string | null
          created_at: string
          email: string
          emr: string | null
          followed_up_at: string | null
          fqhc_size: string | null
          id: string
          interests: string[]
          last_nurture_sent_at: string | null
          message: string | null
          name: string
          number_of_sites: string | null
          nurture_step: number
          organization_name: string | null
          role: string | null
          timeline: string | null
          topic: string | null
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_email_status?: string | null
          confirmation_email_status?: string | null
          created_at?: string
          email: string
          emr?: string | null
          followed_up_at?: string | null
          fqhc_size?: string | null
          id?: string
          interests?: string[]
          last_nurture_sent_at?: string | null
          message?: string | null
          name: string
          number_of_sites?: string | null
          nurture_step?: number
          organization_name?: string | null
          role?: string | null
          timeline?: string | null
          topic?: string | null
          unsubscribed_at?: string | null
        }
        Update: {
          admin_email_status?: string | null
          confirmation_email_status?: string | null
          created_at?: string
          email?: string
          emr?: string | null
          followed_up_at?: string | null
          fqhc_size?: string | null
          id?: string
          interests?: string[]
          last_nurture_sent_at?: string | null
          message?: string | null
          name?: string
          number_of_sites?: string | null
          nurture_step?: number
          organization_name?: string | null
          role?: string | null
          timeline?: string | null
          topic?: string | null
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      download_log: {
        Row: {
          downloaded_at: string
          file_path: string
          id: string
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          downloaded_at?: string
          file_path: string
          id?: string
          order_id?: string | null
        }
        Update: {
          downloaded_at?: string
          file_path?: string
          id?: string
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "download_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          created_at: string
          enabled: boolean
          flag_key: string
          id: string
          min_plan: string | null
          notes: string | null
          organization_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          flag_key: string
          id?: string
          min_plan?: string | null
          notes?: string | null
          organization_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          flag_key?: string
          id?: string
          min_plan?: string | null
          notes?: string | null
          organization_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_flags_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_downloads: {
        Row: {
          buyer_email: string
          buyer_name: string
          buyer_org: string
          claim_ticket: string | null
          claim_ticket_expires_at: string | null
          created_at: string
          download_ip: string | null
          downloaded_at: string | null
          expires_at: string
          id: string
          paid_at: string
          stripe_session_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          buyer_email: string
          buyer_name: string
          buyer_org: string
          claim_ticket?: string | null
          claim_ticket_expires_at?: string | null
          created_at?: string
          download_ip?: string | null
          downloaded_at?: string | null
          expires_at: string
          id?: string
          paid_at?: string
          stripe_session_id: string
          token: string
        }
        Update: {
          buyer_email?: string
          buyer_name?: string
          buyer_org?: string
          claim_ticket?: string | null
          claim_ticket_expires_at?: string | null
          created_at?: string
          download_ip?: string | null
          downloaded_at?: string | null
          expires_at?: string
          id?: string
          paid_at?: string
          stripe_session_id?: string
          token?: string
        }
        Relationships: []
      }
      marketing_posts: {
        Row: {
          body: string
          channel: string
          created_at: string
          created_by: string | null
          hashtags: string[]
          hook: string
          id: string
          link_url: string | null
          posted_at: string | null
          status: string
          topic: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          hashtags?: string[]
          hook?: string
          id?: string
          link_url?: string | null
          posted_at?: string | null
          status?: string
          topic: string
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          created_by?: string | null
          hashtags?: string[]
          hook?: string
          id?: string
          link_url?: string | null
          posted_at?: string | null
          status?: string
          topic?: string
          updated_at?: string
        }
        Relationships: []
      }
      measure_goals: {
        Row: {
          created_at: string
          goal_value: number
          id: string
          measure_id: string
          measurement_year: number
          organization_id: string
          set_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal_value: number
          id?: string
          measure_id: string
          measurement_year: number
          organization_id: string
          set_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          goal_value?: number
          id?: string
          measure_id?: string
          measurement_year?: number
          organization_id?: string
          set_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      measure_signals: {
        Row: {
          assigned_to: string | null
          confirmed_cause: string | null
          created_at: string
          detected_at: string
          detection_rule: string
          dismissal_reason: string | null
          dismissed_by: string | null
          explanation: string | null
          id: string
          measure_id: string | null
          organization_id: string
          pdsa_id: string | null
          scope: string
          severity: string
          signal_type: string
          site_id: string | null
          snoozed_until: string | null
          status: string
          underlying_data: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          confirmed_cause?: string | null
          created_at?: string
          detected_at?: string
          detection_rule: string
          dismissal_reason?: string | null
          dismissed_by?: string | null
          explanation?: string | null
          id?: string
          measure_id?: string | null
          organization_id: string
          pdsa_id?: string | null
          scope?: string
          severity?: string
          signal_type: string
          site_id?: string | null
          snoozed_until?: string | null
          status?: string
          underlying_data?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          confirmed_cause?: string | null
          created_at?: string
          detected_at?: string
          detection_rule?: string
          dismissal_reason?: string | null
          dismissed_by?: string | null
          explanation?: string | null
          id?: string
          measure_id?: string | null
          organization_id?: string
          pdsa_id?: string | null
          scope?: string
          severity?: string
          signal_type?: string
          site_id?: string | null
          snoozed_until?: string | null
          status?: string
          underlying_data?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measure_signals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measure_signals_pdsa_id_fkey"
            columns: ["pdsa_id"]
            isOneToOne: false
            referencedRelation: "pdsa_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measure_signals_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_cents: number
          bundle_ids: string[]
          created_at: string
          currency: string
          customer_email: string
          download_expires_at: string | null
          download_links: NonNullable<Json>
          download_token: string | null
          email_sent_at: string | null
          environment: string
          id: string
          product_ids: string[]
          refunded_at: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          bundle_ids?: string[]
          created_at?: string
          currency?: string
          customer_email: string
          download_expires_at?: string | null
          download_links?: NonNullable<Json>
          download_token?: string | null
          email_sent_at?: string | null
          environment?: string
          id?: string
          product_ids?: string[]
          refunded_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
        }
        Update: {
          amount_cents?: number
          bundle_ids?: string[]
          created_at?: string
          currency?: string
          customer_email?: string
          download_expires_at?: string | null
          download_links?: NonNullable<Json>
          download_token?: string | null
          email_sent_at?: string | null
          environment?: string
          id?: string
          product_ids?: string[]
          refunded_at?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
        }
        Relationships: []
      }
      org_financials: {
        Row: {
          created_at: string
          grant_trend: number
          hrsa_quality_award: number
          id: string
          organization_id: string
          period: string
          revenue_protected: number
          shared_savings: number
          site_id: string | null
          trend: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grant_trend?: number
          hrsa_quality_award?: number
          id?: string
          organization_id: string
          period?: string
          revenue_protected?: number
          shared_savings?: number
          site_id?: string | null
          trend?: number
        }
        Update: {
          created_at?: string
          grant_trend?: number
          hrsa_quality_award?: number
          id?: string
          organization_id?: string
          period?: string
          revenue_protected?: number
          shared_savings?: number
          site_id?: string | null
          trend?: number
        }
        Relationships: [
          {
            foreignKeyName: "org_financials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_financials_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          archived_at: string | null
          created_at: string
          data_mode: string
          id: string
          is_test: boolean
          name: string
          notes: string | null
          npi: string | null
          onboarding_status: string
          org_type: string | null
          owner_id: string | null
          quality_lead_email: string | null
          quality_lead_name: string | null
          reporting_period: string | null
          source: string | null
          stage: string
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          data_mode?: string
          id?: string
          is_test?: boolean
          name: string
          notes?: string | null
          npi?: string | null
          onboarding_status?: string
          org_type?: string | null
          owner_id?: string | null
          quality_lead_email?: string | null
          quality_lead_name?: string | null
          reporting_period?: string | null
          source?: string | null
          stage?: string
          timezone?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          data_mode?: string
          id?: string
          is_test?: boolean
          name?: string
          notes?: string | null
          npi?: string | null
          onboarding_status?: string
          org_type?: string | null
          owner_id?: string | null
          quality_lead_email?: string | null
          quality_lead_name?: string | null
          reporting_period?: string | null
          source?: string | null
          stage?: string
          timezone?: string | null
        }
        Relationships: []
      }
      pdsa_cycles: {
        Row: {
          act_next_steps: string | null
          actual_outcome: string | null
          aim_statement: string | null
          analysis_summary: string | null
          assigned_staff: string[] | null
          baseline_rate: number | null
          clinical_workflow_impact: string | null
          completeness_score: number
          created_at: string
          decision: string | null
          deleted_at: string | null
          deleted_by: string | null
          doc_version: number
          focus_area: string | null
          id: string
          improvement_pct: number | null
          intervention_description: string | null
          measurement_plan: string | null
          measurement_source: string | null
          next_cycle_decision: string | null
          next_cycle_id: string | null
          opened_at: string | null
          organization_id: string
          owner_user_id: string | null
          predicted_outcome: string | null
          prediction: string | null
          previous_cycle_id: string | null
          root_cause: string | null
          site_id: string | null
          start_date: string | null
          status: string
          structured_measures: NonNullable<Json>
          study_results: string | null
          target_end_date: string | null
          target_goal: string | null
          template_id: string | null
          test_description: string | null
          title: string
          uds_measure: string | null
          updated_at: string
          what_didnt_work: string | null
          what_worked: string | null
        }
        ComputedFields: never
        Insert: {
          act_next_steps?: string | null
          actual_outcome?: string | null
          aim_statement?: string | null
          analysis_summary?: string | null
          assigned_staff?: string[] | null
          baseline_rate?: number | null
          clinical_workflow_impact?: string | null
          completeness_score?: number
          created_at?: string
          decision?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          doc_version?: number
          focus_area?: string | null
          id?: string
          improvement_pct?: number | null
          intervention_description?: string | null
          measurement_plan?: string | null
          measurement_source?: string | null
          next_cycle_decision?: string | null
          next_cycle_id?: string | null
          opened_at?: string | null
          organization_id: string
          owner_user_id?: string | null
          predicted_outcome?: string | null
          prediction?: string | null
          previous_cycle_id?: string | null
          root_cause?: string | null
          site_id?: string | null
          start_date?: string | null
          status?: string
          structured_measures?: NonNullable<Json>
          study_results?: string | null
          target_end_date?: string | null
          target_goal?: string | null
          template_id?: string | null
          test_description?: string | null
          title: string
          uds_measure?: string | null
          updated_at?: string
          what_didnt_work?: string | null
          what_worked?: string | null
        }
        Update: {
          act_next_steps?: string | null
          actual_outcome?: string | null
          aim_statement?: string | null
          analysis_summary?: string | null
          assigned_staff?: string[] | null
          baseline_rate?: number | null
          clinical_workflow_impact?: string | null
          completeness_score?: number
          created_at?: string
          decision?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          doc_version?: number
          focus_area?: string | null
          id?: string
          improvement_pct?: number | null
          intervention_description?: string | null
          measurement_plan?: string | null
          measurement_source?: string | null
          next_cycle_decision?: string | null
          next_cycle_id?: string | null
          opened_at?: string | null
          organization_id?: string
          owner_user_id?: string | null
          predicted_outcome?: string | null
          prediction?: string | null
          previous_cycle_id?: string | null
          root_cause?: string | null
          site_id?: string | null
          start_date?: string | null
          status?: string
          structured_measures?: NonNullable<Json>
          study_results?: string | null
          target_end_date?: string | null
          target_goal?: string | null
          template_id?: string | null
          test_description?: string | null
          title?: string
          uds_measure?: string | null
          updated_at?: string
          what_didnt_work?: string | null
          what_worked?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pdsa_cycles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pdsa_cycles_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      pdsa_drafts: {
        Row: {
          created_at: string
          current_step: string
          form_data: NonNullable<Json>
          id: string
          organization_id: string
          pdsa_cycle_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_step?: string
          form_data?: NonNullable<Json>
          id?: string
          organization_id: string
          pdsa_cycle_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_step?: string
          form_data?: NonNullable<Json>
          id?: string
          organization_id?: string
          pdsa_cycle_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pdsa_evidence: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          note: string | null
          organization_id: string
          pdsa_cycle_id: string
          size_bytes: number | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          note?: string | null
          organization_id: string
          pdsa_cycle_id: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          note?: string | null
          organization_id?: string
          pdsa_cycle_id?: string
          size_bytes?: number | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      playbook_leads: {
        Row: {
          created_at: string
          full_name: string
          health_center_name: string
          id: string
          last_nurture_sent_at: string | null
          notes: string | null
          nurture_step: number
          reminder_sent_at: string | null
          role: string
          source: string
          tags: string[]
          welcome_sent_at: string | null
          work_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          health_center_name: string
          id?: string
          last_nurture_sent_at?: string | null
          notes?: string | null
          nurture_step?: number
          reminder_sent_at?: string | null
          role: string
          source?: string
          tags?: string[]
          welcome_sent_at?: string | null
          work_email: string
        }
        Update: {
          created_at?: string
          full_name?: string
          health_center_name?: string
          id?: string
          last_nurture_sent_at?: string | null
          notes?: string | null
          nurture_step?: number
          reminder_sent_at?: string | null
          role?: string
          source?: string
          tags?: string[]
          welcome_sent_at?: string | null
          work_email?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          is_internal: boolean
          last_active_at: string | null
          last_login_at: string | null
          organization_id: string | null
          staff_role: string | null
          welcome_email_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          is_internal?: boolean
          last_active_at?: string | null
          last_login_at?: string | null
          organization_id?: string | null
          staff_role?: string | null
          welcome_email_sent_at?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_internal?: boolean
          last_active_at?: string | null
          last_login_at?: string | null
          organization_id?: string | null
          staff_role?: string | null
          welcome_email_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      qi_meetings: {
        Row: {
          agenda_summary: string[]
          attendees: string[]
          chair_name: string | null
          created_at: string
          created_by: string | null
          id: string
          key_decisions: string[]
          meeting_date: string
          organization_id: string
          site_id: string | null
        }
        ComputedFields: never
        Insert: {
          agenda_summary?: string[]
          attendees?: string[]
          chair_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key_decisions?: string[]
          meeting_date: string
          organization_id: string
          site_id?: string | null
        }
        Update: {
          agenda_summary?: string[]
          attendees?: string[]
          chair_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key_decisions?: string[]
          meeting_date?: string
          organization_id?: string
          site_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qi_meetings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qi_meetings_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      qi_oversight_roles: {
        Row: {
          area: string
          created_at: string
          documentation_location: string | null
          id: string
          organization_id: string
          owner_name_override: string | null
          owner_role: string | null
          review_frequency: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          area: string
          created_at?: string
          documentation_location?: string | null
          id?: string
          organization_id: string
          owner_name_override?: string | null
          owner_role?: string | null
          review_frequency?: string | null
          sort_order?: number
        }
        Update: {
          area?: string
          created_at?: string
          documentation_location?: string | null
          id?: string
          organization_id?: string
          owner_name_override?: string | null
          owner_role?: string | null
          review_frequency?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "qi_oversight_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      qi_report_approvals: {
        Row: {
          approver_name_snapshot: string | null
          approver_title_snapshot: string | null
          approver_user_id: string | null
          created_at: string
          decided_at: string
          decision: string
          decision_note: string | null
          id: string
          organization_id: string
          report_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          approver_name_snapshot?: string | null
          approver_title_snapshot?: string | null
          approver_user_id?: string | null
          created_at?: string
          decided_at?: string
          decision: string
          decision_note?: string | null
          id?: string
          organization_id: string
          report_id: string
          role: string
        }
        Update: {
          approver_name_snapshot?: string | null
          approver_title_snapshot?: string | null
          approver_user_id?: string | null
          created_at?: string
          decided_at?: string
          decision?: string
          decision_note?: string | null
          id?: string
          organization_id?: string
          report_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "qi_report_approvals_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "qi_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      qi_report_board_actions: {
        Row: {
          created_at: string
          detail: string | null
          due_date: string | null
          id: string
          kind: string
          organization_id: string
          owner_user_id: string | null
          report_id: string
          resolved_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          organization_id: string
          owner_user_id?: string | null
          report_id: string
          resolved_at?: string | null
          title: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          kind?: string
          organization_id?: string
          owner_user_id?: string | null
          report_id?: string
          resolved_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "qi_report_board_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "qi_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      qi_reports: {
        Row: {
          ai_draft_meta: NonNullable<Json>
          board_sections: NonNullable<Json>
          committee_sections: NonNullable<Json>
          created_at: string
          generated_by: string | null
          id: string
          organization_id: string
          period_end: string | null
          period_label: string
          period_start: string | null
          report_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_draft_meta?: NonNullable<Json>
          board_sections?: NonNullable<Json>
          committee_sections?: NonNullable<Json>
          created_at?: string
          generated_by?: string | null
          id?: string
          organization_id: string
          period_end?: string | null
          period_label: string
          period_start?: string | null
          report_type?: string
          status?: string
          updated_at?: string
        }
        Update: {
          ai_draft_meta?: NonNullable<Json>
          board_sections?: NonNullable<Json>
          committee_sections?: NonNullable<Json>
          created_at?: string
          generated_by?: string | null
          id?: string
          organization_id?: string
          period_end?: string | null
          period_label?: string
          period_start?: string | null
          report_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      readiness_submissions: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          email: string
          email_sent_at: string | null
          first_name: string
          health_center: string | null
          id: string
          score: number
          source: string | null
          state: string | null
          tier: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          email: string
          email_sent_at?: string | null
          first_name: string
          health_center?: string | null
          id?: string
          score: number
          source?: string | null
          state?: string | null
          tier: string
          user_agent?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          email?: string
          email_sent_at?: string | null
          first_name?: string
          health_center?: string | null
          id?: string
          score?: number
          source?: string | null
          state?: string | null
          tier?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      record_revisions: {
        Row: {
          changed_by: string | null
          created_at: string
          field_name: string
          id: string
          new_value: string | null
          old_value: string | null
          organization_id: string
          record_id: string
          record_type: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          field_name: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          organization_id: string
          record_id: string
          record_type: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          field_name?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          organization_id?: string
          record_id?: string
          record_type?: string
        }
        Relationships: []
      }
      sales_contacts: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_decision_maker: boolean
          linkedin_url: string | null
          notes: string | null
          opted_out_at: string | null
          prospect_id: string
          title: string | null
          verified_at: string | null
          verified_source_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          is_decision_maker?: boolean
          linkedin_url?: string | null
          notes?: string | null
          opted_out_at?: string | null
          prospect_id: string
          title?: string | null
          verified_at?: string | null
          verified_source_url?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_decision_maker?: boolean
          linkedin_url?: string | null
          notes?: string | null
          opted_out_at?: string | null
          prospect_id?: string
          title?: string | null
          verified_at?: string | null
          verified_source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_contacts_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_lead_links: {
        Row: {
          created_at: string
          id: string
          prospect_id: string
          source_id: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          prospect_id: string
          source_id: string
          source_table: string
        }
        Update: {
          created_at?: string
          id?: string
          prospect_id?: string
          source_id?: string
          source_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_lead_links_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          prospect_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          prospect_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          prospect_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_notes_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_onboarding_checks: {
        Row: {
          done_at: string
          id: string
          linked_organization_id: string
          milestone_day: number
          note: string | null
        }
        ComputedFields: never
        Insert: {
          done_at?: string
          id?: string
          linked_organization_id: string
          milestone_day: number
          note?: string | null
        }
        Update: {
          done_at?: string
          id?: string
          linked_organization_id?: string
          milestone_day?: number
          note?: string | null
        }
        Relationships: []
      }
      sales_outreach_drafts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          body: string
          channel: string
          contact_id: string | null
          created_at: string
          created_by: string | null
          id: string
          prospect_id: string
          rejected_reason: string | null
          sent_at: string | null
          status: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          body: string
          channel?: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          prospect_id: string
          rejected_reason?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string
          channel?: string
          contact_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          prospect_id?: string
          rejected_reason?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_outreach_drafts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "sales_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_outreach_drafts_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_prospects: {
        Row: {
          city: string | null
          created_at: string
          created_by: string | null
          estimated_value_cents: number | null
          hrsa_directory_url: string | null
          id: string
          is_fqhc: boolean | null
          kind: string
          linked_organization_id: string | null
          name: string
          next_action: string | null
          next_action_due: string | null
          opt_out_reason: string | null
          opted_out_at: string | null
          partner_type: string | null
          research_notes: string | null
          site_count: number | null
          source_date: string | null
          source_url: string | null
          stage: string
          state: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          estimated_value_cents?: number | null
          hrsa_directory_url?: string | null
          id?: string
          is_fqhc?: boolean | null
          kind?: string
          linked_organization_id?: string | null
          name: string
          next_action?: string | null
          next_action_due?: string | null
          opt_out_reason?: string | null
          opted_out_at?: string | null
          partner_type?: string | null
          research_notes?: string | null
          site_count?: number | null
          source_date?: string | null
          source_url?: string | null
          stage?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          created_by?: string | null
          estimated_value_cents?: number | null
          hrsa_directory_url?: string | null
          id?: string
          is_fqhc?: boolean | null
          kind?: string
          linked_organization_id?: string | null
          name?: string
          next_action?: string | null
          next_action_due?: string | null
          opt_out_reason?: string | null
          opted_out_at?: string | null
          partner_type?: string | null
          research_notes?: string | null
          site_count?: number | null
          source_date?: string | null
          source_url?: string | null
          stage?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      sales_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      sales_stage_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          from_stage: string | null
          id: string
          prospect_id: string
          to_stage: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          from_stage?: string | null
          id?: string
          prospect_id: string
          to_stage: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          from_stage?: string | null
          id?: string
          prospect_id?: string
          to_stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_stage_history_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_suppressions: {
        Row: {
          created_at: string
          domain: string | null
          email: string | null
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain?: string | null
          email?: string | null
          id?: string
          reason?: string | null
        }
        Update: {
          created_at?: string
          domain?: string | null
          email?: string | null
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      sales_tasks: {
        Row: {
          created_at: string
          created_by: string | null
          done_at: string | null
          due_date: string | null
          id: string
          prospect_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          id?: string
          prospect_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          id?: string
          prospect_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_tasks_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "sales_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: []
      }
      store_bundles: {
        Row: {
          buyer_guidance: string | null
          created_at: string
          currency: string
          hero_emoji: string | null
          hero_icon: string | null
          hero_image_url: string | null
          id: string
          included_product_ids: string[]
          long_description: string | null
          name: string
          preview_image_urls: string[]
          price_cents: number
          short_description: string | null
          slug: string
          sort_order: number
          status: string
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_guidance?: string | null
          created_at?: string
          currency?: string
          hero_emoji?: string | null
          hero_icon?: string | null
          hero_image_url?: string | null
          id?: string
          included_product_ids?: string[]
          long_description?: string | null
          name: string
          preview_image_urls?: string[]
          price_cents: number
          short_description?: string | null
          slug: string
          sort_order?: number
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Update: {
          buyer_guidance?: string | null
          created_at?: string
          currency?: string
          hero_emoji?: string | null
          hero_icon?: string | null
          hero_image_url?: string | null
          id?: string
          included_product_ids?: string[]
          long_description?: string | null
          name?: string
          preview_image_urls?: string[]
          price_cents?: number
          short_description?: string | null
          slug?: string
          sort_order?: number
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      store_product_files: {
        Row: {
          created_at: string
          file_path: string
          id: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          product_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "store_product_files_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "store_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_products: {
        Row: {
          bullets: NonNullable<Json>
          buyer_guidance: string | null
          category: string
          created_at: string
          currency: string
          faqs: NonNullable<Json>
          file_count: number
          hero_emoji: string | null
          hero_icon: string | null
          hero_image_url: string | null
          id: string
          is_coming_soon: boolean
          long_description: string | null
          name: string
          preview_image_urls: string[]
          price_cents: number
          sample_file_url: string | null
          sample_preview_url: string | null
          short_description: string | null
          slug: string
          sort_order: number
          status: string
          stripe_price_id: string | null
          stripe_product_id: string | null
          uds_framing: string | null
          updated_at: string
          whats_inside: NonNullable<Json>
          who_its_for: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          bullets?: NonNullable<Json>
          buyer_guidance?: string | null
          category: string
          created_at?: string
          currency?: string
          faqs?: NonNullable<Json>
          file_count?: number
          hero_emoji?: string | null
          hero_icon?: string | null
          hero_image_url?: string | null
          id?: string
          is_coming_soon?: boolean
          long_description?: string | null
          name: string
          preview_image_urls?: string[]
          price_cents: number
          sample_file_url?: string | null
          sample_preview_url?: string | null
          short_description?: string | null
          slug: string
          sort_order?: number
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          uds_framing?: string | null
          updated_at?: string
          whats_inside?: NonNullable<Json>
          who_its_for?: NonNullable<Json>
        }
        Update: {
          bullets?: NonNullable<Json>
          buyer_guidance?: string | null
          category?: string
          created_at?: string
          currency?: string
          faqs?: NonNullable<Json>
          file_count?: number
          hero_emoji?: string | null
          hero_icon?: string | null
          hero_image_url?: string | null
          id?: string
          is_coming_soon?: boolean
          long_description?: string | null
          name?: string
          preview_image_urls?: string[]
          price_cents?: number
          sample_file_url?: string | null
          sample_preview_url?: string | null
          short_description?: string | null
          slug?: string
          sort_order?: number
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          uds_framing?: string | null
          updated_at?: string
          whats_inside?: NonNullable<Json>
          who_its_for?: NonNullable<Json>
        }
        Relationships: []
      }
      store_waitlist_signups: {
        Row: {
          created_at: string
          email: string
          id: string
          intent: string
          product_slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          intent?: string
          product_slug: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          intent?: string
          product_slug?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          environment: string
          id: string
          organization_id: string
          plan: string
          renews_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          id?: string
          organization_id: string
          plan?: string
          renews_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          environment?: string
          id?: string
          organization_id?: string
          plan?: string
          renews_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          acknowledged: boolean
          assigned_role: string | null
          created_at: string
          due_date: string | null
          id: string
          organization_id: string
          pdsa_cycle_id: string | null
          priority: string
          site_id: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          acknowledged?: boolean
          assigned_role?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          organization_id: string
          pdsa_cycle_id?: string | null
          priority?: string
          site_id?: string | null
          status?: string
          title: string
        }
        Update: {
          acknowledged?: boolean
          assigned_role?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          organization_id?: string
          pdsa_cycle_id?: string | null
          priority?: string
          site_id?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_pdsa_cycle_id_fkey"
            columns: ["pdsa_cycle_id"]
            isOneToOne: false
            referencedRelation: "pdsa_cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      team_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          email_sent_at: string | null
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          email_sent_at?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          status?: string
          token?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          email_sent_at?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      uds_targets: {
        Row: {
          created_at: string
          id: string
          measure_id: string
          organization_id: string
          target_value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measure_id: string
          organization_id: string
          target_value: number
        }
        Update: {
          created_at?: string
          id?: string
          measure_id?: string
          organization_id?: string
          target_value?: number
        }
        Relationships: []
      }
      uds_trends: {
        Row: {
          created_at: string
          id: string
          measure_id: string
          month: string
          organization_id: string
          site_id: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measure_id: string
          month: string
          organization_id: string
          site_id?: string | null
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          measure_id?: string
          month?: string
          organization_id?: string
          site_id?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "uds_trends_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uds_trends_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string
          event_name: string
          id: string
          metadata: Json | null
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_name: string
          id?: string
          metadata?: Json | null
          organization_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_name?: string
          id?: string
          metadata?: Json | null
          organization_id?: string
          user_id?: string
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
        ComputedFields: never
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
      admin_delete_organization: {
        Args: { _org_id: string }
        Returns: undefined
      }
      admin_email_health_log: {
        Args: {
          p_end: string
          p_limit?: number
          p_offset?: number
          p_start: string
          p_status?: string
          p_templates?: string[]
        }
        Returns: {
          created_at: string
          error_message: string
          id: string
          message_id: string
          recipient_email: string
          status: string
          template_name: string
          total_count: number
        }[]
      }
      admin_email_health_stats: {
        Args: {
          p_end: string
          p_start: string
          p_status?: string
          p_templates?: string[]
        }
        Returns: {
          cnt: number
          status: string
        }[]
      }
      admin_email_templates: {
        Args: Record<PropertyKey, never>
        Returns: {
          template_name: string
        }[]
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_created_at: string
          email: string
          email_confirmed_at: string
          full_name: string
          id: string
          last_sign_in_at: string
          organization_id: string
          organization_name: string
          profile_created_at: string
          profile_updated_at: string
          staff_role: string
        }[]
      }
      admin_org_delete_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          table_name: string
        }[]
      }
      backfill_barriers_from_cycles: {
        Args: { _org_id: string }
        Returns: number
      }
      can_edit_measure_goals: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_cron_secret: { Args: Record<PropertyKey, never>; Returns: string }
      get_user_org_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_founder_admin: { Args: { _user_id: string }; Returns: boolean }
      is_org_admin: { Args: { _user_id: string }; Returns: boolean }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      org_access_status: { Args: { _org_id: string }; Returns: string }
      org_workspace_readable: { Args: { _org_id: string }; Returns: boolean }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      reset_stale_generating_drafts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      seed_demo_data: { Args: { org_id: string }; Returns: undefined }
      slugify: { Args: { input: string }; Returns: string }
    }
    Enums: {
      app_role:
        | "founder_admin"
        | "internal_support"
        | "org_admin"
        | "standard_user"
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
      app_role: [
        "founder_admin",
        "internal_support",
        "org_admin",
        "standard_user",
      ],
    },
  },
} as const

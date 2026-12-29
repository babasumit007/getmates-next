export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type NotificationKind =
  | "activity_invitation"
  | "activity_join_request"
  | "activity_join_approved"
  | "activity_join_rejected"
  | "activity_merged"
  | "group_join_request"
  | "group_join_approved"
  | "group_invitation"
  | "group_proposal_created"
  | "group_proposal_approved"
  | "group_proposal_rejected";

export type ReportReason =
  | "SPAM"
  | "HARASSMENT"
  | "FAKE_PROFILE"
  | "COMMERCIAL_PROMOTION"
  | "INAPPROPRIATE_CONTENT"
  | "SUSPICIOUS_SCAM"
  | "OTHER";

export type ProfileGender =
  | "male"
  | "female"
  | "non_binary"
  | "prefer_not_to_say";

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        {
          id: string;
          username: string | null;
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          avatar_path: string | null;
          city: string | null;
          country_code: string | null;
          gender: ProfileGender | null;
          date_of_birth: string | null;
          profession: string | null;
          interests: string[];
          onboarding_completed_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          username?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_path?: string | null;
          city?: string | null;
          country_code?: string | null;
          gender?: ProfileGender | null;
          date_of_birth?: string | null;
          profession?: string | null;
          interests?: string[];
          onboarding_completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          username?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_path?: string | null;
          city?: string | null;
          country_code?: string | null;
          gender?: ProfileGender | null;
          date_of_birth?: string | null;
          profession?: string | null;
          interests?: string[];
          onboarding_completed_at?: string | null;
          updated_at?: string;
        }
      >;
      user_roles: Table<
        { user_id: string; role: "admin"; created_at: string },
        { user_id: string; role: "admin"; created_at?: string },
        never
      >;
      categories: Table<
        {
          id: string;
          name: string;
          description: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        },
        never,
        never
      >;
      blocks: Table<
        {
          id: string;
          blocker_user_id: string;
          blocked_user_id: string;
          created_at: string;
        },
        { blocked_user_id: string },
        never
      >;
      reports: Table<
        {
          id: string;
          reporter_id: string;
          target_type: "user" | "group" | "activity";
          target_id: string;
          reason: ReportReason;
          details: string | null;
          status: "pending" | "reviewed" | "resolved" | "dismissed";
          created_at: string;
          updated_at: string;
        },
        {
          target_type: "user" | "group" | "activity";
          target_id: string;
          reason: ReportReason;
          details?: string | null;
        },
        { status?: "pending" | "reviewed" | "resolved" | "dismissed" }
      >;
      groups: Table<
        {
          id: string;
          name: string;
          description: string | null;
          creator_id: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        never,
        never
      >;
      group_members: Table<
        {
          group_id: string;
          user_id: string;
          role: "admin" | "member";
          status: "active" | "left" | "removed";
          joined_at: string;
        },
        never,
        never
      >;
      group_join_requests: Table<
        {
          id: string;
          group_id: string;
          requester_id: string;
          status: "pending" | "approved" | "rejected" | "cancelled";
          created_at: string;
          updated_at: string;
        },
        { group_id: string },
        { status: "approved" | "rejected" | "cancelled" }
      >;
      group_invitations: Table<
        {
          id: string;
          group_id: string;
          inviter_id: string;
          invitee_id: string;
          status: "pending" | "accepted" | "declined" | "cancelled";
          created_at: string;
          updated_at: string;
        },
        { group_id: string; invitee_id: string },
        { status: "accepted" | "declined" | "cancelled" }
      >;
      activity_proposals: Table<
        {
          id: string;
          group_id: string;
          proposer_id: string;
          title: string;
          description: string | null;
          category: string;
          starts_at: string;
          ends_at: string | null;
          timezone: string;
          location_name: string | null;
          city: string | null;
          min_participants: number;
          max_participants: number | null;
          status: "open" | "approved" | "rejected" | "expired";
          activity_id: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          group_id: string;
          title: string;
          description?: string | null;
          category: string;
          starts_at: string;
          ends_at?: string | null;
          timezone?: string;
          location_name?: string | null;
          city?: string | null;
          min_participants?: number;
          max_participants?: number | null;
        },
        { status: "rejected" }
      >;
      proposal_interests: Table<
        {
          proposal_id: string;
          user_id: string;
          created_at: string;
        },
        { proposal_id: string },
        never
      >;
      activities: Table<
        {
          id: string;
          created_by: string;
          group_id: string | null;
          title: string;
          description: string | null;
          category: string;
          starts_at: string;
          ends_at: string | null;
          timezone: string;
          location_name: string | null;
          city: string | null;
          visibility: "public" | "invite_only" | "group_only";
          status: "draft" | "published" | "cancelled" | "completed" | "merged";
          merged_into_id: string | null;
          min_participants: number | null;
          max_participants: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          created_by?: string;
          group_id?: string | null;
          title: string;
          description?: string | null;
          category: string;
          starts_at: string;
          ends_at?: string | null;
          timezone?: string;
          location_name?: string | null;
          city?: string | null;
          visibility?: "public" | "invite_only" | "group_only";
          status?: "draft" | "published" | "cancelled" | "completed" | "merged";
          merged_into_id?: string | null;
          min_participants?: number | null;
          max_participants?: number | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          title?: string;
          description?: string | null;
          category?: string;
          starts_at?: string;
          ends_at?: string | null;
          timezone?: string;
          location_name?: string | null;
          city?: string | null;
          visibility?: "public" | "invite_only" | "group_only";
          status?: "draft" | "published" | "cancelled" | "completed" | "merged";
          merged_into_id?: string | null;
          min_participants?: number | null;
          max_participants?: number | null;
          updated_at?: string;
        }
      >;
      activity_members: Table<
        {
          activity_id: string;
          user_id: string;
          role: "organizer" | "participant";
          status: "accepted" | "left";
          attendance_status: "pending" | "attended" | "no_show";
          joined_at: string;
        },
        {
          activity_id: string;
          user_id?: string;
          role?: "organizer" | "participant";
          status?: "accepted" | "left";
          attendance_status?: "pending" | "attended" | "no_show";
          joined_at?: string;
        },
        { status?: "accepted" | "left"; attendance_status?: "pending" | "attended" | "no_show" }
      >;
      ratings: Table<
        {
          id: string;
          activity_id: string;
          rater_id: string;
          ratee_id: string;
          score: number;
          comment: string | null;
          created_at: string;
        },
        {
          activity_id: string;
          ratee_id: string;
          score: number;
          comment?: string | null;
        },
        never
      >;
      activity_join_requests: Table<
        {
          id: string;
          activity_id: string;
          requester_id: string;
          message: string | null;
          status: "pending" | "approved" | "rejected" | "cancelled";
          created_at: string;
          updated_at: string;
        },
        { activity_id: string; message?: string | null },
        { status: "approved" | "rejected" | "cancelled" }
      >;
      activity_messages: Table<
        {
          id: string;
          activity_id: string;
          user_id: string;
          content: string;
          created_at: string;
        },
        { activity_id: string; content: string },
        never
      >;
      activity_invitations: Table<
        {
          id: string;
          activity_id: string;
          inviter_id: string;
          invitee_id: string;
          status: "pending" | "accepted" | "declined" | "cancelled";
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          activity_id: string;
          inviter_id?: string;
          invitee_id: string;
          status?: "pending" | "accepted" | "declined" | "cancelled";
          created_at?: string;
          updated_at?: string;
        },
        { status?: "pending" | "accepted" | "declined" | "cancelled"; updated_at?: string }
      >;
      notifications: Table<
        {
          id: string;
          recipient_id: string;
          actor_id: string | null;
          activity_id: string | null;
          invitation_id: string | null;
          group_id: string | null;
          group_invitation_id: string | null;
          group_join_request_id: string | null;
          proposal_id: string | null;
          kind: NotificationKind;
          read_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          recipient_id: string;
          actor_id?: string | null;
          activity_id?: string | null;
          invitation_id?: string | null;
          group_id?: string | null;
          group_invitation_id?: string | null;
          group_join_request_id?: string | null;
          proposal_id?: string | null;
          kind: NotificationKind;
          read_at?: string | null;
          created_at?: string;
        },
        { read_at?: string | null }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_activity_host: { Args: { p_activity_id: string }; Returns: boolean };
      can_view_activity: { Args: { p_activity_id: string }; Returns: boolean };
      can_join_public_activity: { Args: { p_activity_id: string }; Returns: boolean };
      can_participate_in_activity: { Args: { p_activity_id: string }; Returns: boolean };
      is_blocked_with_current_user: { Args: { p_other_user_id: string }; Returns: boolean };
      is_group_member: { Args: { p_group_id: string }; Returns: boolean };
      is_group_admin: { Args: { p_group_id: string }; Returns: boolean };
      create_group: {
        Args: { p_name: string; p_description: string | null };
        Returns: string;
      };
      update_group: {
        Args: { p_group_id: string; p_name: string; p_description: string | null };
        Returns: undefined;
      };
      leave_group: {
        Args: { p_group_id: string };
        Returns: undefined;
      };
      transfer_group_admin_and_leave: {
        Args: { p_group_id: string; p_new_admin_id: string };
        Returns: undefined;
      };
      delete_group: {
        Args: { p_group_id: string };
        Returns: undefined;
      };
      manage_group_member: {
        Args: {
          p_group_id: string;
          p_target_user_id: string;
          p_action: "remove" | "promote" | "demote";
        };
        Returns: undefined;
      };
      approve_activity_proposal: {
        Args: { p_proposal_id: string };
        Returns: string;
      };
      mark_attendance: {
        Args: {
          p_activity_id: string;
          p_user_id: string;
          p_status: "pending" | "attended" | "no_show";
        };
        Returns: undefined;
      };
      can_rate_participant: {
        Args: { p_activity_id: string; p_ratee_id: string };
        Returns: boolean;
      };
      get_member_reputation: {
        Args: { p_user_id: string };
        Returns: { average_score: number; rating_count: number }[];
      };
      merge_activities: {
        Args: { p_source_activity_id: string; p_target_activity_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

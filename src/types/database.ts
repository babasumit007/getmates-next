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

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        {
          id: string;
          username: string | null;
          display_name: string;
          bio: string | null;
          avatar_url: string | null;
          avatar_path: string | null;
          city: string | null;
          country_code: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          username?: string | null;
          display_name: string;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_path?: string | null;
          city?: string | null;
          country_code?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        {
          username?: string | null;
          display_name?: string;
          bio?: string | null;
          avatar_url?: string | null;
          avatar_path?: string | null;
          city?: string | null;
          country_code?: string | null;
          updated_at?: string;
        }
      >;
      user_roles: Table<
        { user_id: string; role: "admin"; created_at: string },
        { user_id: string; role: "admin"; created_at?: string },
        never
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
      activities: Table<
        {
          id: string;
          created_by: string;
          title: string;
          description: string | null;
          category: string;
          starts_at: string;
          ends_at: string | null;
          timezone: string;
          location_name: string | null;
          city: string | null;
          visibility: "public" | "invite_only";
          status: "draft" | "published" | "cancelled" | "completed";
          max_participants: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          created_by?: string;
          title: string;
          description?: string | null;
          category: string;
          starts_at: string;
          ends_at?: string | null;
          timezone?: string;
          location_name?: string | null;
          city?: string | null;
          visibility?: "public" | "invite_only";
          status?: "draft" | "published" | "cancelled" | "completed";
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
          visibility?: "public" | "invite_only";
          status?: "draft" | "published" | "cancelled" | "completed";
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
          joined_at: string;
        },
        {
          activity_id: string;
          user_id?: string;
          role?: "organizer" | "participant";
          status?: "accepted" | "left";
          joined_at?: string;
        },
        { status?: "accepted" | "left" }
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
          kind: "activity_invitation";
          read_at: string | null;
          created_at: string;
        },
        {
          id?: string;
          recipient_id: string;
          actor_id?: string | null;
          activity_id?: string | null;
          invitation_id?: string | null;
          kind: "activity_invitation";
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
      create_group: {
        Args: { p_name: string; p_description: string | null };
        Returns: string;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

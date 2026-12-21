/** Formatos devolvidos pela API v1 (docs/api-v1.md no repositório Laravel). */

export type Church = {
  id: number;
  slug: string;
  name: string;
  short_name: string;
  city: string;
  state: string;
  label: string;
  address: string | null;
  phone: string | null;
};

export type UserStatus = 'active' | 'inactive';

export type Profile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: { value: UserStatus; label: string };
  status_changed_at: string | null;
  is_super_admin: boolean;
  ministerial_title: { id: number; name: string } | null;
  primary_church: Church | null;
  churches: Church[];
  /** Chaves das permissões (todas, para o administrador geral). */
  permissions: string[];
  created_at: string | null;
};

export type LoginResponse = {
  token: string;
  token_type: 'Bearer';
  expires_at: string;
  user: Profile;
};

export type Paginated<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type Lookups = {
  churches: Church[];
  ministerial_titles: { id: number; name: string }[];
  ministry_roles: { id: number; name: string }[];
  appointment_types: { id: number; name: string; is_sensitive: boolean }[];
  reminder_options: { minutes: number; label: string }[];
  permissions: { key: string; label: string }[];
};

export type Named = { id: number; name: string };

export type ConfirmationStatus = 'pending' | 'confirmed' | 'unavailable' | 'cancelled';

export type Assignment = {
  id: number;
  role: Named | null;
  instructions: string | null;
  confirmation_status: { value: ConfirmationStatus; label: string };
  response_note: string | null;
  responded_at: string | null;
};

export type Appointment = {
  id: number;
  title: string;
  type: Named;
  church: { id: number; short_name: string; city: string; state: string };
  location: string | null;
  address: string | null;
  city: string;
  starts_at: string;
  ends_at: string;
  status: { value: 'scheduled' | 'cancelled'; label: string };
  is_private: boolean;
  is_schedule: boolean;
  is_responsible: boolean;
  description: string | null;
  notes: string | null;
  reminders: { minutes_before: number; label: string }[];
  my_assignments: Assignment[];
  /** Só para quem administra o compromisso. */
  responsible: Named | null;
  participants: (Assignment & { user: { id: number; name: string; status: UserStatus } })[] | null;
  can: { edit: boolean; administer: boolean };
};

export type MyAssignment = Assignment & {
  can_respond: boolean;
  appointment: {
    id: number;
    title: string;
    type: string;
    church: string;
    location: string | null;
    address: string | null;
    city: string;
    starts_at: string;
    ends_at: string;
    status: { value: 'scheduled' | 'cancelled'; label: string };
  };
};

export type InboxItem = {
  id: string;
  kind: string;
  title: string;
  body: string;
  appointment_id?: number | null;
  participant_id?: number | null;
  notice_id?: number | null;
  user_id?: number | null;
  read_at: string | null;
  created_at: string;
};

export type AdminSummary = {
  counts: {
    today: number;
    upcoming_week: number;
    pending_confirmations: number;
    unavailable: number;
    inactive_with_future: number;
    conflicts: number;
    users_active: number;
    users_inactive: number;
  };
  upcoming: Appointment[];
};

export type AppVersionInfo = {
  version_name: string;
  version_code: number;
  notes: string | null;
  size_bytes: number;
  sha256: string;
  update_available: boolean;
  is_mandatory: boolean;
  download_url: string;
} | null;

export type AgendaFilters = {
  from: string;
  to: string;
  scope?: 'mine' | 'all';
  church_id?: number;
};

export type AppointmentInput = {
  church_id: number;
  appointment_type_id: number;
  title: string;
  location?: string | null;
  address?: string | null;
  city?: string | null;
  starts_at: string;
  ends_at: string;
  description?: string | null;
  notes?: string | null;
  is_private?: boolean;
  reminders?: number[];
};

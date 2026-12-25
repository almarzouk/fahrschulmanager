export type Role = "owner" | "office" | "instructor" | "student";

export interface Me {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_demo: boolean;
  locale: "de" | "en";
  school: { id: number; name: string; slug: string } | null;
  instructor_id: number | null;
  student_id: number | null;
}

export interface Student {
  id: number;
  number: string;
  status: "active" | "exam_ready" | "passed" | "paused" | "cancelled";
  first_name: string;
  last_name: string;
  full_name: string;
  birth_date: string | null;
  is_minor: boolean;
  license_class?: string;
  license_class_id: number;
  transmission: string;
  branch?: { id: number; name: string };
  instructor?: { id: number; name: string } | null;
  email?: string | null;
  phone?: string | null;
  street?: string | null;
  postal_code?: string | null;
  city?: string | null;
  readiness_confirmed_at: string | null;
  training_finished_at: string | null;
  anonymized: boolean;
  created_at: string | null;
}

export interface StudentDetail extends Student {
  guardian: { name: string; email: string | null; phone: string | null; consent_given_at: string | null } | null;
  contract: { id: number; number: string; status: "draft" | "active" | "terminated"; signed_at: string | null; activated_at: string | null } | null;
  documents: StudentDocument[];
  authority_application: { status: string; submitted_on: string | null; approved_on: string | null; authority: string | null; reference: string | null } | null;
  account: AccountSummary | null;
}

export interface StudentDocument {
  id?: number;
  type: "eye_test" | "first_aid" | "photo" | "id_card";
  status: "missing" | "received" | "verified";
  received_on: string | null;
  valid_until: string | null;
}

export interface AccountSummary {
  charged: number;
  credited: number;
  balance: number;
  unbilled: number;
}

export interface Lesson {
  id: number;
  starts_at: string;
  ends_at: string;
  minutes: number;
  status: "booked" | "completed" | "cancelled" | "late_cancelled" | "no_show";
  booked_via: string;
  type?: { code: string; name_de: string; name_en: string };
  student?: { id: number; name: string; number: string };
  instructor?: { id: number; name: string; color: string };
  vehicle?: { id: number; plate: string; name: string } | null;
  instructor_notes: string | null;
  start_km: number | null;
  end_km: number | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  fee_waived: boolean;
  waiver_reason: string | null;
  locked: boolean;
  signature?: { signer_name: string; signed_at: string; svg: string; hash: string } | null;
  ratings?: { skill_id: number; rating: number }[];
  corrections?: { field: string; old_value: string | null; new_value: string | null; reason: string; created_at: string }[];
}

export interface ReadinessItem {
  key: string;
  mode: "fixed" | "instructor_judgement";
  required: number | null;
  done: number;
  ok: boolean;
}

export interface Progress {
  lessons_completed: number;
  minutes_completed: number;
  lessons_upcoming: number;
  theory_attended: number;
  skills: { id: number; code: string; category: string; name_de: string; name_en: string; rating: number | null }[];
  skill_score: number;
  readiness: { ready_for_theory: boolean; ready_for_practical: boolean; theory_passed: boolean; items: ReadinessItem[] };
}

export interface Invoice {
  id: number;
  number: string;
  kind: "invoice" | "cancellation";
  status: "open" | "paid" | "cancelled";
  issued_on: string;
  due_on: string;
  overdue_days: number;
  net_cents: number;
  vat_cents: number;
  gross_cents: number;
  paid_cents: number;
  open_cents: number;
  recipient: { name?: string; street?: string; postal_code?: string; city?: string };
  cancels_invoice_id: number | null;
  student?: { id: number; name: string; number: string };
  lines?: { description: string; service_date: string | null; quantity: number; vat_rate_bp: number; net_cents: number; vat_cents: number; gross_cents: number }[];
  dunning_level?: number;
}

export interface Instructor {
  id: number;
  name: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  email?: string;
  license_classes: string[];
  daily_max_minutes: number;
  color: string;
  is_active: boolean;
  branch?: { id: number; name: string };
  availability?: { weekday: number; starts_at: string; ends_at: string }[];
  absences?: { id: number; starts_on: string; ends_on: string; reason: string; note: string | null }[];
  students_count?: number;
}

export interface Meta {
  license_classes: { id: number; code: string; name_de: string; name_en: string; min_age: number }[];
  lesson_types: { id: number; code: string; name_de: string; name_en: string; default_minutes: number }[];
  skills: { id: number; code: string; category: string; name_de: string; name_en: string }[];
  theory_topics: { id: number; kind: string; number: number; license_class: string | null; title_de: string; title_en: string }[];
  branches: { id: number; name: string; city: string }[];
  instructors: { id: number; first_name: string; last_name: string; color: string; branch_id: number; license_classes: string[] }[];
  vehicles: { id: number; plate: string; make: string; model: string; branch_id: number; license_class: string; transmission: string }[];
}

export interface Slot {
  starts_at: string;
  ends_at: string;
}

export interface CalendarData {
  lessons: Lesson[];
  theory: { id: number; starts_at: string; ends_at: string; topic: string; number: number; kind: string; instructor: { id: number; name: string }; attendees: number; capacity: number }[];
  absences: { id: number; instructor_id: number; instructor: string; starts_on: string; ends_on: string; reason: string }[];
  vehicle_blocks: { id: number; plate: string; starts_at: string; ends_at: string; kind: string }[];
}

/** One week of the charts, see LessonTrends in the API. */
export interface TrendWeek {
  week: string;
  minutes: number;
  types: Record<string, number>;
  lost: Record<string, number>;
}

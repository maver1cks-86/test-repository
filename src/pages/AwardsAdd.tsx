import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { achievementsApi, Achievement, AchievementPerson } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/use-toast";
import { PageWrapper } from "@/components/ui/PageWrapper";
import { ArrowLeft, Save, Trophy, User } from "lucide-react";
import { motion } from "framer-motion";
import { awardDetailPath } from "@/lib/routeConstants";

// ─── Form Field Component ─────────────────────────────────────────────────────

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls =
  "w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 transition-all bg-white text-gray-900";
const selectCls = inputCls + " appearance-none cursor-pointer";

// ─── Empty Form ───────────────────────────────────────────────────────────────

type FormData = {
  achievement_title: string;
  person_id: string;
  dept_id: string;
  category_id: string;
  achievement_type: string;
  academic_year: string;
  competition_event: string;
  awarding_org_event: string;
  date_period: string;
  prize_award: string;
  research_topic: string;
  guide_coguide: string;
  notes: string;
};

const EMPTY_FORM: FormData = {
  achievement_title: "",
  person_id: "",
  dept_id: "",
  category_id: "",
  achievement_type: "",
  academic_year: "",
  competition_event: "",
  awarding_org_event: "",
  date_period: "",
  prize_award: "",
  research_topic: "",
  guide_coguide: "",
  notes: "",
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AwardsAdd() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { hasRole } = useAuth();

  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [personSearch, setPersonSearch] = useState("");
  const [persons, setPersons] = useState<AchievementPerson[]>([]);
  const [showPersonDrop, setShowPersonDrop] = useState(false);
  const personTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load filters (departments, categories, academic years)
  const { data: filtersResp } = useQuery({
    queryKey: ["ach-filters"],
    queryFn: () => achievementsApi.getFilters(),
    staleTime: 5 * 60_000,
  });
  const filters = filtersResp?.data ?? { departments: [], categories: [], academic_years: [], record_types: [] };

  // Load existing record for edit
  const { data: existingResp, isLoading: loadingRecord } = useQuery({
    queryKey: ["award-detail", id],
    queryFn: () => achievementsApi.getById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingResp?.data) {
      const a = existingResp.data;
      setForm({
        achievement_title: a.achievement_title ?? "",
        person_id: String(a.person_id ?? ""),
        dept_id: String(a.dept_id ?? ""),
        category_id: String(a.category_id ?? ""),
        achievement_type: a.achievement_type ?? "",
        academic_year: a.academic_year ?? "",
        competition_event: a.competition_event ?? "",
        awarding_org_event: a.awarding_org_event ?? "",
        date_period: a.date_period ?? "",
        prize_award: a.prize_award ?? "",
        research_topic: a.research_topic ?? "",
        guide_coguide: a.guide_coguide ?? "",
        notes: a.notes ?? "",
      });
      setPersonSearch(a.person?.person_name ?? "");
    }
  }, [existingResp]);

  // Person search debounce
  useEffect(() => {
    if (!personSearch.trim()) { setPersons([]); return; }
    if (personTimer.current) clearTimeout(personTimer.current);
    personTimer.current = setTimeout(async () => {
      try {
        const res = await achievementsApi.getPersons(personSearch);
        setPersons(res.data ?? []);
        setShowPersonDrop(true);
      } catch { setPersons([]); }
    }, 300);
  }, [personSearch]);

  const createMutation = useMutation({
    mutationFn: (data: Omit<Achievement, "achievement_id" | "person" | "department" | "category">) =>
      achievementsApi.create(data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["ach-list"] });
      queryClient.invalidateQueries({ queryKey: ["ach-stats"] });
      toast({ title: "Achievement created successfully" });
      navigate(awardDetailPath(res.data.achievement_id));
    },
    onError: (err: Error) => {
      toast({ title: "Create failed", description: err.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<Omit<Achievement, "achievement_id" | "person" | "department" | "category">>) =>
      achievementsApi.update(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["award-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["ach-list"] });
      queryClient.invalidateQueries({ queryKey: ["ach-stats"] });
      toast({ title: "Achievement updated successfully" });
      navigate(awardDetailPath(id!));
    },
    onError: (err: Error) => {
      toast({ title: "Update failed", description: err.message, variant: "destructive" });
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.achievement_title.trim()) errs.achievement_title = "Title is required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildPayload = () => ({
    achievement_title: form.achievement_title.trim(),
    person_id: form.person_id ? parseInt(form.person_id, 10) : null,
    dept_id: form.dept_id ? parseInt(form.dept_id, 10) : null,
    category_id: form.category_id ? parseInt(form.category_id, 10) : null,
    achievement_type: form.achievement_type || null,
    academic_year: form.academic_year || null,
    competition_event: form.competition_event || null,
    awarding_org_event: form.awarding_org_event || null,
    date_period: form.date_period || null,
    prize_award: form.prize_award || null,
    research_topic: form.research_topic || null,
    guide_coguide: form.guide_coguide || null,
    notes: form.notes || null,
    source_file: null, // file upload not yet implemented
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (isEdit) {
      updateMutation.mutate(buildPayload());
    } else {
      createMutation.mutate(buildPayload());
    }
  };

  const set = (key: keyof FormData, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const isAdmin = hasRole("admin") || hasRole("faculty");

  if (!isAdmin) {
    return (
      <PageWrapper>
        <p className="text-center py-20 text-gray-500">Access denied.</p>
      </PageWrapper>
    );
  }

  if (isEdit && loadingRecord) {
    return (
      <PageWrapper>
        <div className="space-y-4 max-w-3xl mx-auto">
          <div className="h-9 w-40 rounded-xl animate-pulse bg-gray-100" />
          <div className="h-96 rounded-2xl animate-pulse bg-gray-100" />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <motion.div
        className="max-w-3xl space-y-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <ArrowLeft size={15} /> Back
        </button>

        {/* Header */}
        <div
          className="rounded-2xl p-6 text-white"
          style={{ background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%)" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Trophy size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {isEdit ? "Edit Achievement" : "New Achievement"}
              </h1>
              <p className="text-white/70 text-sm mt-0.5">
                {isEdit ? "Update the achievement details" : "Record a new award or achievement"}
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 space-y-5">
          {/* Title */}
          <FormField label="Achievement Title" required>
            <input
              className={inputCls}
              value={form.achievement_title}
              onChange={(e) => set("achievement_title", e.target.value)}
              placeholder="Enter achievement title"
            />
            {errors.achievement_title && (
              <p className="text-xs text-red-500 mt-1">{errors.achievement_title}</p>
            )}
          </FormField>

          {/* Person search */}
          <FormField label="Person">
            <div className="relative">
              <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                <User size={14} className="text-gray-400" />
              </div>
              <input
                className={inputCls + " pl-9"}
                value={personSearch}
                onChange={(e) => {
                  setPersonSearch(e.target.value);
                  if (!e.target.value) set("person_id", "");
                }}
                onFocus={() => { if (persons.length) setShowPersonDrop(true); }}
                onBlur={() => setTimeout(() => setShowPersonDrop(false), 150)}
                placeholder="Search by name…"
              />
              {showPersonDrop && persons.length > 0 && (
                <ul className="absolute z-20 left-0 right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                  {persons.map((p) => (
                    <li
                      key={p.person_id}
                      className="px-4 py-2.5 hover:bg-blue-50 cursor-pointer text-sm"
                      onMouseDown={() => {
                        set("person_id", String(p.person_id));
                        setPersonSearch(p.person_name);
                        setShowPersonDrop(false);
                      }}
                    >
                      <span className="font-medium text-gray-900">{p.person_name}</span>
                      <span className="ml-2 text-xs text-gray-400">{p.record_type}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Department */}
            <FormField label="Department">
              <select
                className={selectCls}
                value={form.dept_id}
                onChange={(e) => set("dept_id", e.target.value)}
              >
                <option value="">— Select Department —</option>
                {filters.departments.map((d) => (
                  <option key={d.dept_id} value={String(d.dept_id)}>
                    {d.dept_code} — {d.dept_name}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Category */}
            <FormField label="Category">
              <select
                className={selectCls}
                value={form.category_id}
                onChange={(e) => set("category_id", e.target.value)}
              >
                <option value="">— Select Category —</option>
                {filters.categories.map((c) => (
                  <option key={c.category_id} value={String(c.category_id)}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Achievement Type */}
            <FormField label="Achievement Type">
              <select
                className={selectCls}
                value={form.achievement_type}
                onChange={(e) => set("achievement_type", e.target.value)}
              >
                <option value="">— Select Type —</option>
                <option value="Individual">Individual</option>
                <option value="Team">Team</option>
                <option value="Research">Research</option>
                <option value="Sports">Sports</option>
                <option value="Cultural">Cultural</option>
                <option value="Other">Other</option>
              </select>
            </FormField>

            {/* Academic Year */}
            <FormField label="Academic Year">
              <select
                className={selectCls}
                value={form.academic_year}
                onChange={(e) => set("academic_year", e.target.value)}
              >
                <option value="">— Select Year —</option>
                {filters.academic_years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </FormField>

            {/* Competition / Event */}
            <FormField label="Competition / Event">
              <input
                className={inputCls}
                value={form.competition_event}
                onChange={(e) => set("competition_event", e.target.value)}
                placeholder="Name of competition or event"
              />
            </FormField>

            {/* Awarding Organisation */}
            <FormField label="Awarding Organisation">
              <input
                className={inputCls}
                value={form.awarding_org_event}
                onChange={(e) => set("awarding_org_event", e.target.value)}
                placeholder="Organisation that gave the award"
              />
            </FormField>

            {/* Date / Period */}
            <FormField label="Date / Period">
              <input
                className={inputCls}
                value={form.date_period}
                onChange={(e) => set("date_period", e.target.value)}
                placeholder="e.g. March 2024"
              />
            </FormField>

            {/* Prize / Award */}
            <FormField label="Prize / Award">
              <input
                className={inputCls}
                value={form.prize_award}
                onChange={(e) => set("prize_award", e.target.value)}
                placeholder="e.g. Gold Medal, First Prize"
              />
            </FormField>

            {/* Research Topic */}
            <FormField label="Research Topic">
              <input
                className={inputCls}
                value={form.research_topic}
                onChange={(e) => set("research_topic", e.target.value)}
                placeholder="Topic (if research-related)"
              />
            </FormField>

            {/* Guide / Co-guide */}
            <FormField label="Guide / Co-Guide">
              <input
                className={inputCls}
                value={form.guide_coguide}
                onChange={(e) => set("guide_coguide", e.target.value)}
                placeholder="Name of guide"
              />
            </FormField>
          </div>

          {/* Notes */}
          <FormField label="Notes">
            <textarea
              className={inputCls}
              rows={3}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Additional notes…"
            />
          </FormField>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50 transition"
              style={{ backgroundColor: "#2563EB" }}
            >
              <Save size={14} />
              {isPending ? (isEdit ? "Updating…" : "Creating…") : (isEdit ? "Update" : "Create")}
            </button>
          </div>
        </form>
      </motion.div>
    </PageWrapper>
  );
}

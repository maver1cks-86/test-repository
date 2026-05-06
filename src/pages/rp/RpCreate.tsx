import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, Save, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { rpApi, RpProject } from "@/services/api";
import { ROUTES } from "@/lib/routeConstants";

// Re-export as both create AND edit (id param present = edit mode)
export default function RpCreate() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<Partial<RpProject>>({
    title: "",
    department: "",
    abstract: "",
    funding_agency: "",
    agency_scientist: "",
    agency_scientist_email: "",
    file_number: "",
    sanction_date: "",
    sanctioned_amount_lakhs: undefined,
    start_date: "",
    end_date: "",
    duration_months: undefined,
    objectives: "",
    deliverables: "",
    status: "ongoing",
    is_public_visible: false,
  });

  // Load existing data in edit mode
  const { data: existingData, isLoading: loadingProject } = useQuery({
    queryKey: ["rp-detail", id],
    queryFn: () => rpApi.getOne(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit && existingData?.data) {
      const data = existingData.data;
      setForm({
        title: data.title,
        department: data.department ?? "",
        abstract: data.abstract ?? "",
        funding_agency: data.funding_agency ?? "",
        agency_scientist: data.agency_scientist ?? "",
        agency_scientist_email: data.agency_scientist_email ?? "",
        file_number: data.file_number ?? "",
        sanction_date: data.sanction_date ? data.sanction_date.split("T")[0] : "",
        sanctioned_amount_lakhs: data.sanctioned_amount_lakhs ?? undefined,
        start_date: data.start_date ? data.start_date.split("T")[0] : "",
        end_date: data.end_date ? data.end_date.split("T")[0] : "",
        duration_months: data.duration_months ?? undefined,
        objectives: data.objectives ?? "",
        deliverables: data.deliverables ?? "",
        status: data.status ?? "ongoing",
        is_public_visible: data.is_public_visible ?? false,
      });
    }
  }, [isEdit, existingData]);

  const createMutation = useMutation({
    mutationFn: (payload: Partial<RpProject>) => rpApi.create(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["rp-list"] });
      queryClient.invalidateQueries({ queryKey: ["rp-stats"] });
      toast({ title: "Project created successfully" });
      navigate(`${ROUTES.FUNDED_PROJECTS}/${res.data.id}`);
    },
    onError: () => toast({ title: "Failed to create project", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<RpProject>) => rpApi.update(id!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rp-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["rp-list"] });
      toast({ title: "Project updated successfully" });
      navigate(`${ROUTES.FUNDED_PROJECTS}/${id}`);
    },
    onError: () => toast({ title: "Failed to update project", variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      sanctioned_amount_lakhs: form.sanctioned_amount_lakhs ? Number(form.sanctioned_amount_lakhs) : undefined,
      duration_months: form.duration_months ? Number(form.duration_months) : undefined,
    };
    if (isEdit) updateMutation.mutate(payload);
    else createMutation.mutate(payload);
  };

  const set = (field: keyof RpProject, value: string | number | boolean | undefined) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isEdit && loadingProject) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto"
        >
          <Button
            variant="ghost"
            className="text-white/70 hover:text-white hover:bg-white/10 mb-4 -ml-2"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex items-center gap-3">
            <FlaskConical className="w-7 h-7 text-blue-300" />
            <h1 className="text-2xl font-bold text-white">
              {isEdit ? "Edit Research Project" : "New Research Project"}
            </h1>
          </div>
        </motion.div>
      </div>

      {/* Form */}
      <div className="max-w-3xl mx-auto px-6 py-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-gray-800">Project Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="title">Project Title <span className="text-red-500">*</span></Label>
                <Input
                  id="title"
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  required
                  placeholder="Full project title"
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={form.department ?? ""}
                    onChange={(e) => set("department", e.target.value)}
                    placeholder="e.g. Computer Science"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select value={form.status ?? "ongoing"} onValueChange={(v) => set("status", v)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ongoing">Ongoing</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="submitted">Submitted</SelectItem>
                      <SelectItem value="pipeline">Pipeline</SelectItem>
                      <SelectItem value="terminated">Terminated</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="abstract">Abstract</Label>
                <Textarea
                  id="abstract"
                  value={form.abstract ?? ""}
                  onChange={(e) => set("abstract", e.target.value)}
                  placeholder="Brief project abstract"
                  rows={3}
                  className="mt-1"
                />
              </div>
            </CardContent>
          </Card>

          {/* Funding Details */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-gray-800">Funding Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="funding_agency">Funding Agency</Label>
                  <Input
                    id="funding_agency"
                    value={form.funding_agency ?? ""}
                    onChange={(e) => set("funding_agency", e.target.value)}
                    placeholder="e.g. DST, SERB, DRDO"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="file_number">File / Sanction Number</Label>
                  <Input
                    id="file_number"
                    value={form.file_number ?? ""}
                    onChange={(e) => set("file_number", e.target.value)}
                    placeholder="e.g. DST/INT/2024/001"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="agency_scientist">Agency Scientist / Contact</Label>
                  <Input
                    id="agency_scientist"
                    value={form.agency_scientist ?? ""}
                    onChange={(e) => set("agency_scientist", e.target.value)}
                    placeholder="Name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="agency_scientist_email">Agency Contact Email</Label>
                  <Input
                    id="agency_scientist_email"
                    type="email"
                    value={form.agency_scientist_email ?? ""}
                    onChange={(e) => set("agency_scientist_email", e.target.value)}
                    placeholder="email@agency.gov.in"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sanction_date">Sanction Date</Label>
                  <Input
                    id="sanction_date"
                    type="date"
                    value={form.sanction_date ?? ""}
                    onChange={(e) => set("sanction_date", e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="sanctioned_amount_lakhs">Sanctioned Amount (Lakhs ₹)</Label>
                  <Input
                    id="sanctioned_amount_lakhs"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.sanctioned_amount_lakhs ?? ""}
                    onChange={(e) => set("sanctioned_amount_lakhs", e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="e.g. 25.5"
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-gray-800">Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="start_date">Start Date</Label>
                  <Input
                    id="start_date"
                    type="date"
                    value={form.start_date ?? ""}
                    onChange={(e) => set("start_date", e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="end_date">End Date</Label>
                  <Input
                    id="end_date"
                    type="date"
                    value={form.end_date ?? ""}
                    onChange={(e) => set("end_date", e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="duration_months">Duration (Months)</Label>
                  <Input
                    id="duration_months"
                    type="number"
                    min="1"
                    max="120"
                    value={form.duration_months ?? ""}
                    onChange={(e) => set("duration_months", e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="36"
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Objectives & Deliverables */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-gray-800">Objectives & Deliverables</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="objectives">Objectives</Label>
                <Textarea
                  id="objectives"
                  value={form.objectives ?? ""}
                  onChange={(e) => set("objectives", e.target.value)}
                  rows={3}
                  placeholder="Key objectives of the project"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="deliverables">Deliverables</Label>
                <Textarea
                  id="deliverables"
                  value={form.deliverables ?? ""}
                  onChange={(e) => set("deliverables", e.target.value)}
                  rows={3}
                  placeholder="Expected deliverables"
                  className="mt-1"
                />
              </div>
            </CardContent>
          </Card>

          {/* Visibility */}
          <Card className="border-0 shadow-sm">
            <CardContent className="pt-5">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_public_visible ?? false}
                  onChange={(e) => set("is_public_visible", e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <div>
                  <p className="font-medium text-sm text-gray-800">Public Visibility</p>
                  <p className="text-xs text-gray-500">Show this project on the public-facing portal</p>
                </div>
              </label>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-3 pb-6">
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="bg-blue-700 hover:bg-blue-800 min-w-28">
              <Save className="w-4 h-4 mr-1.5" />
              {isPending ? "Saving…" : isEdit ? "Save Changes" : "Create Project"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

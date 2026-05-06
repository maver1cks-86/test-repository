import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/services/api";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, BookOpen } from "lucide-react";
import { motion, Variants } from "framer-motion";

const pageVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.35, ease: "easeOut" } 
  },
};

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1">{label}</label>
      {multiline ? (
        <textarea
          rows={4}
          className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary bg-background resize-vertical"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type="text"
          className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary bg-background"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

export default function PublicationEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: pub, isLoading } = useQuery({
    queryKey: ["publication-edit", id],
    queryFn: async () => {
      const response = await api.get<any>(`/v1/publications/${id}`, false);
      return response.data;
    },
    enabled: !!id,
  });

  // Form state - initialise from pub when loaded
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!pub) return;
    const init: Record<string, string> = {
      Faculty_name: pub.facultyName ?? "",
      Name_of_authors: pub.authors ?? "",
      Title_of_the_paper: pub.title ?? "",
      National_International: pub.scope ?? "",
      Indexing: (Array.isArray(pub.indexing) ? pub.indexing.join(", ") : pub.indexing) ?? "",
      Name_of_the_publisher: pub.publisher ?? "",
      DOI_of_paper: pub.doi ?? "",
      Vol_Issue_Pg_ISBN: pub.vol_issue_pg ?? "",
    };
    if (pub.publicationType === "journal") {
      init.Name_of_the_Journal = pub.journal ?? "";
    } else if (pub.publicationType === "conference") {
      init.Name_of_the_Conference = pub.journal ?? "";
    } else {
      init.Name_of_the_Journal_Conference = pub.journal ?? "";
    }
    setForm(init);
  }, [pub]);

  const set = (key: string) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error("No id");
      const match = id.match(/^(journal|conference|bookchapter)-(\d+)$/);
      if (!match) throw new Error("Invalid publication id format");
      const [, type, numStr] = match;
      const num = parseInt(numStr);

      const payload: Record<string, string> = { ...form };

      // Map the venue field key to the type-specific column name
      const venueValue = payload.Name_of_the_Journal ?? payload.Name_of_the_Conference ?? payload.Name_of_the_Journal_Conference ?? "";
      delete payload.Name_of_the_Journal;
      delete payload.Name_of_the_Conference;
      delete payload.Name_of_the_Journal_Conference;

      if (type === "journal") {
        payload.Name_of_the_Journal = venueValue;
      } else if (type === "conference") {
        payload.Name_of_the_Conference = venueValue;
      } else {
        payload.Name_of_the_Journal_Conference = venueValue;
      }

      const endpoint =
        type === "journal" ? `/v1/journals/${num}` :
        type === "conference" ? `/v1/conferences/${num}` :
        `/v1/bookchapters/${num}`;

      return axiosInstance.put(endpoint, payload);
    },
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => navigate(`/publications/${id}`), 1200);
    },
    onError: (err: Error) => {
      setError(err.message || "Failed to save publication");
    },
  });

  if (!hasRole("admin")) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16">
        <p className="text-muted-foreground">You do not have permission to edit publications.</p>
        <Link
          to="/publications"
          className="mt-4 inline-flex items-center gap-1 text-primary hover:underline text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Publications
        </Link>
      </div>
    );
  }

  if (isLoading || !pub) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="h-4 w-48 bg-muted rounded animate-pulse" />
        <div className="h-10 w-3/4 bg-muted rounded animate-pulse" />
        <div className="h-64 bg-muted rounded-2xl animate-pulse" />
      </div>
    );
  }

  const venueLabel =
    pub.publicationType === "journal"
      ? "Journal Name"
      : pub.publicationType === "conference"
      ? "Conference Name"
      : "Book / Journal Name";

  return (
    <motion.div
      className="max-w-3xl mx-auto space-y-6"
      variants={pageVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground transition-colors">Research</Link>
        <span>/</span>
        <Link to="/publications" className="hover:text-foreground transition-colors">Publications</Link>
        <span>/</span>
        <Link to={`/publications/${id}`} className="hover:text-foreground transition-colors truncate max-w-xs">
          {pub.title?.length > 40 ? `${pub.title.slice(0, 40)}…` : pub.title ?? "Detail"}
        </Link>
        <span>/</span>
        <span className="text-foreground font-medium">Edit</span>
      </nav>

      <Link
        to={`/publications/${id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Publication
      </Link>

      {/* Edit Form */}
      <div className="rounded-2xl border bg-card shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 mb-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold">Edit Publication</h1>
          <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary capitalize">
            {pub.publicationType}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Field
              label="Title"
              value={form.Title_of_the_paper ?? ""}
              onChange={set("Title_of_the_paper")}
            />
          </div>
          <Field label="Faculty Name" value={form.Faculty_name ?? ""} onChange={set("Faculty_name")} />
          <div className="sm:col-span-2">
            <Field
              label="Authors"
              value={form.Name_of_authors ?? ""}
              onChange={set("Name_of_authors")}
            />
          </div>
          <div className="sm:col-span-2">
            <Field
              label={venueLabel}
              value={
                form.Name_of_the_Journal ??
                form.Name_of_the_Conference ??
                form.Name_of_the_Journal_Conference ??
                ""
              }
              onChange={
                pub.publicationType === "journal"
                  ? set("Name_of_the_Journal")
                  : pub.publicationType === "conference"
                  ? set("Name_of_the_Conference")
                  : set("Name_of_the_Journal_Conference")
              }
            />
          </div>
          <Field
            label="National / International"
            value={form.National_International ?? ""}
            onChange={set("National_International")}
          />
          <Field
            label="Indexing"
            value={form.Indexing ?? ""}
            onChange={set("Indexing")}
          />
          <Field
            label="Publisher"
            value={form.Name_of_the_publisher ?? ""}
            onChange={set("Name_of_the_publisher")}
          />
          <Field
            label="DOI"
            value={form.DOI_of_paper ?? ""}
            onChange={set("DOI_of_paper")}
          />
          <div className="sm:col-span-2">
            <Field
              label="Volume / Issue / Pages / ISBN / ISSN"
              value={form.Vol_Issue_Pg_ISBN ?? ""}
              onChange={set("Vol_Issue_Pg_ISBN")}
            />
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
        )}
        {saved && (
          <p className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">
            Saved! Redirecting…
          </p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || saved}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? "Saving…" : "Save Changes"}
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/publications/${id}`}>Cancel</Link>
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

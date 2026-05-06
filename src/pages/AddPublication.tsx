import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, BookOpen } from "lucide-react";
import { motion } from "framer-motion";

const pageVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

type PubType = "journal" | "conference" | "bookchapter";

function Field({
  label,
  value,
  onChange,
  multiline = false,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {multiline ? (
        <textarea
          rows={3}
          className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary bg-background resize-vertical"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
        />
      ) : (
        <input
          type="text"
          className="w-full text-sm border rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-primary bg-background"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
        />
      )}
    </div>
  );
}

const EMPTY_FORM = {
  Faculty_name: "",
  Name_of_authors: "",
  Title_of_the_paper: "",
  venue: "",
  National_International: "",
  Date_of_Publication: "",
  Vol_Issue_Pg_ISBN: "",
  Indexing: "",
  Name_of_the_publisher: "",
  DOI_of_paper: "",
  abstract: "",
  keywords: "",
};

export default function AddPublication() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();

  const [pubType, setPubType] = useState<PubType>("journal");
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY_FORM) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!form.Title_of_the_paper.trim()) throw new Error("Title is required");

      const endpoint =
        pubType === "journal"
          ? "/v1/journals"
          : pubType === "conference"
          ? "/v1/conferences"
          : "/v1/bookchapters";

      // Determine next S_No: fetch last record (sorted desc by S_No) and increment.
      // Note: concurrent creates could collide; acceptable for admin-only usage.
      const countRes = await axiosInstance.get(endpoint + "?limit=1&sortOrder=desc") as { data?: { S_No?: number }[] };
      const existingRows = countRes?.data ?? [];
      const maxSNo = existingRows.length > 0 ? (existingRows[0].S_No ?? 0) : 0;
      const nextSNo = maxSNo + 1;

      const payload: Record<string, string | number> = {
        S_No: nextSNo,
        Faculty_name: form.Faculty_name,
        Name_of_authors: form.Name_of_authors,
        Title_of_the_paper: form.Title_of_the_paper,
        National_International: form.National_International,
        Date_of_Publication: form.Date_of_Publication,
        Vol_Issue_Pg_ISBN: form.Vol_Issue_Pg_ISBN,
        Indexing: form.Indexing,
        Name_of_the_publisher: form.Name_of_the_publisher,
        DOI_of_paper: form.DOI_of_paper,
      };

      if (pubType === "journal") {
        payload.Name_of_the_Journal = form.venue;
        payload.abstract = form.abstract;
        payload.keywords = form.keywords;
      } else if (pubType === "conference") {
        payload.Name_of_the_Conference = form.venue;
        payload.abstract = form.abstract;
        payload.keywords = form.keywords;
      } else {
        payload.Name_of_the_Journal_Conference = form.venue;
      }

      return axiosInstance.post(endpoint, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["publications"] });
      navigate("/publications");
    },
    onError: (err: Error) => {
      setError(err.message || "Failed to add publication");
    },
  });

  if (!hasRole("admin")) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16">
        <p className="text-muted-foreground">You do not have permission to add publications.</p>
        <Link
          to="/publications"
          className="mt-4 inline-flex items-center gap-1 text-primary hover:underline text-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Publications
        </Link>
      </div>
    );
  }

  const venueLabel =
    pubType === "journal" ? "Journal Name" : pubType === "conference" ? "Conference Name" : "Book / Journal Name";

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
        <span className="text-foreground font-medium">Add Publication</span>
      </nav>

      <Link
        to="/publications"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Publications
      </Link>

      {/* Form */}
      <div className="rounded-2xl border bg-card shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2 mb-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold">Add Publication</h1>
        </div>

        {/* Publication Type */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-2">
            Publication Type <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2 flex-wrap">
            {(["journal", "conference", "bookchapter"] as PubType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPubType(t)}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition capitalize ${
                  pubType === t
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-input hover:border-primary/50"
                }`}
              >
                {t === "bookchapter" ? "Book Chapter" : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Field
              label="Title of the Paper"
              value={form.Title_of_the_paper}
              onChange={set("Title_of_the_paper")}
              required
            />
          </div>
          <Field label="Faculty Name" value={form.Faculty_name} onChange={set("Faculty_name")} />
          <div className="sm:col-span-2">
            <Field label="Authors" value={form.Name_of_authors} onChange={set("Name_of_authors")} />
          </div>
          <div className="sm:col-span-2">
            <Field label={venueLabel} value={form.venue} onChange={set("venue")} />
          </div>
          <Field
            label="National / International"
            value={form.National_International}
            onChange={set("National_International")}
          />
          <Field label="Indexing (e.g. SCI, Scopus)" value={form.Indexing} onChange={set("Indexing")} />
          <Field label="Date of Publication (DDMMYYYY)" value={form.Date_of_Publication} onChange={set("Date_of_Publication")} />
          <Field label="Publisher" value={form.Name_of_the_publisher} onChange={set("Name_of_the_publisher")} />
          <div className="sm:col-span-2">
            <Field
              label="Volume / Issue / Pages / ISBN / ISSN"
              value={form.Vol_Issue_Pg_ISBN}
              onChange={set("Vol_Issue_Pg_ISBN")}
            />
          </div>
          <div className="sm:col-span-2">
            <Field label="DOI" value={form.DOI_of_paper} onChange={set("DOI_of_paper")} />
          </div>
          {pubType !== "bookchapter" && (
            <>
              <div className="sm:col-span-2">
                <Field label="Abstract" value={form.abstract} onChange={set("abstract")} multiline />
              </div>
              <div className="sm:col-span-2">
                <Field label="Keywords (comma-separated)" value={form.keywords} onChange={set("keywords")} />
              </div>
            </>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button
            onClick={() => { setError(null); addMutation.mutate(); }}
            disabled={addMutation.isPending}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {addMutation.isPending ? "Saving…" : "Add Publication"}
          </Button>
          <Button variant="outline" asChild>
            <Link to="/publications">Cancel</Link>
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

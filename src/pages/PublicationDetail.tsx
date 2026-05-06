import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, publicationsTableApi as publicationsApi } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink, BookOpen, User, Calendar, Tag, Building, Pencil, Trash2 } from "lucide-react";
import { motion, Variants } from "framer-motion";

const pageVariants: Variants = {
  hidden: { opacity: 0, y: 40 },
  visible: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.4, ease: "easeOut" } 
  },
};

export default function PublicationDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const navigate = useNavigate();

  const { data: pub, isLoading } = useQuery({
    queryKey: ["publication", id],
    queryFn: async () => {
      const response = await api.get<any>(`/v1/publications/${id}`, false);
      return response.data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="h-4 w-48 bg-muted rounded animate-pulse" />
        <div className="h-10 w-3/4 bg-muted rounded animate-pulse" />
        <div className="h-48 bg-muted rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!pub) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16">
        <p className="text-muted-foreground text-lg">Publication not found</p>
        <Link to="/publications" className="mt-4 inline-flex items-center gap-1 text-primary hover:underline text-sm">
          <ArrowLeft className="h-4 w-4" /> Back to Publications
        </Link>
      </div>
    );
  }

  const indexingTags: string[] = pub.indexing ? (Array.isArray(pub.indexing) ? pub.indexing : [pub.indexing]) : [];
  const venueLabel = pub.publicationType === 'journal' ? 'Journal' : pub.publicationType === 'conference' ? 'Conference' : 'Book/Chapter';
  const venueName = pub.journal || pub.conference || pub.bookchapter || null;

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
        <span className="text-foreground font-medium line-clamp-1 max-w-xs">
          {pub.title?.length > 50 ? `${pub.title.slice(0, 50)}…` : pub.title ?? "Detail"}
        </span>
      </nav>

      {/* Back link */}
      <button
        onClick={() => navigate(-1)}
        aria-label="Go back"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {/* Hero Header */}
      <div
        className="rounded-xl px-6 py-5 text-white relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 60%, #3B82F6 100%)" }}
      >
        <div
          className="absolute -right-8 -top-8 rounded-full opacity-10"
          style={{ width: 160, height: 160, backgroundColor: "white" }}
        />
        <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex items-center justify-center rounded-lg shrink-0 mt-1" style={{ width: 44, height: 44, backgroundColor: "rgba(255,255,255,0.2)" }}>
              <BookOpen size={24} style={{ color: "white" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {pub.year && (
                  <Badge variant="outline" className="text-[10px] uppercase border-white/30 text-white bg-white/10 px-2 py-0">
                    {pub.year}
                  </Badge>
                )}
                {pub.publicationType && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase" style={{ backgroundColor: "rgba(255,255,255,0.2)", color: "white" }}>
                    {venueLabel}
                  </span>
                )}
              </div>
              <h1 className="text-xl md:text-2xl font-bold leading-tight">
                {pub.title ?? "Untitled Publication"}
              </h1>
              {(pub.facultyName || pub.authors) && (
                <p className="text-white/80 text-sm mt-1 font-medium line-clamp-1">
                  By: {pub.facultyName || pub.authors}
                </p>
              )}
            </div>
          </div>

          {hasRole("admin") && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border border-white/30 gap-1.5"
              >
                <Link to={`/publications/${id}/edit`}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
              </Button>
              <Button
                size="sm"
                className="bg-red-500/80 hover:bg-red-500 text-white gap-1.5"
                onClick={() => {
                   if (window.confirm("Are you sure you want to delete this publication?")) {
                     publicationsApi.deleteByCompositeId(id!).then(() => navigate('/publications'));
                   }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {venueName && (
          <div className="rounded-2xl border bg-card shadow-sm p-5">
            <MetaField icon={Building} label={venueLabel} value={venueName} />
          </div>
        )}
        {pub.publisher && (
          <div className="rounded-2xl border bg-card shadow-sm p-5">
            <MetaField icon={Building} label="Publisher" value={pub.publisher} />
          </div>
        )}
        {pub.scope && (
          <div className="rounded-2xl border bg-card shadow-sm p-5">
            <MetaField icon={Tag} label="Scope" value={pub.scope} />
          </div>
        )}
        {indexingTags.length > 0 && (
          <div className="rounded-2xl border bg-card shadow-sm p-5">
            <div className="flex items-start gap-2">
              <Tag className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Indexing</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {indexingTags.map(tag => (
                    <Badge key={tag} variant="secondary" className="text-[10px] py-0">{tag}</Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Abstract */}
      <div className="rounded-2xl border bg-card shadow-sm p-6">
        <h2 className="font-semibold text-base mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" /> Abstract
        </h2>
        {pub.abstract ? (
          <p className="text-sm text-muted-foreground leading-relaxed">{pub.abstract}</p>
        ) : (
          <p className="text-sm text-muted-foreground italic">No abstract provided.</p>
        )}
      </div>

      {/* Keywords */}
      {pub.keywords && typeof pub.keywords === 'string' && (
        <div className="rounded-2xl border bg-card shadow-sm p-6">
          <h2 className="font-semibold text-base mb-3 flex items-center gap-2">
            <Tag className="h-4 w-4 text-primary" /> Keywords
          </h2>
          <div className="flex flex-wrap gap-2">
            {pub.keywords.split(/[,;]+/).map((kw: string) => kw.trim()).filter(Boolean).map((kw: string) => (
              <Badge key={kw} variant="secondary" className="text-xs">{kw}</Badge>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        {pub.doi && (
          <Button variant="outline" asChild>
            <a href={`https://doi.org/${pub.doi}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" /> View DOI
            </a>
          </Button>
        )}
        {hasRole("admin") && (
          <Button asChild variant="secondary">
            <Link to={`/publications/${id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" /> Edit Publication
            </Link>
          </Button>
        )}
      </div>
    </motion.div>
  );
}

function MetaField({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground capitalize">{value}</p>
      </div>
    </div>
  );
}

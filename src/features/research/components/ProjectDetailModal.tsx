import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, DollarSign, Building2, User, Users, Clock, ExternalLink, CheckCircle, Activity, Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/use-toast';
import { ResearchProject, researchProjectsApi } from '../services/researchApi';

interface ProjectDetailModalProps {
  project: ResearchProject | null;
  onClose: () => void;
}

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 p-3 rounded-xl" style={{ backgroundColor: '#F9FAFB' }}>
      <div className="mt-0.5 p-2 rounded-lg shrink-0" style={{ backgroundColor: '#EFF6FF' }}>
        <Icon size={14} style={{ color: '#2563EB' }} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide" style={{ color: '#9CA3AF' }}>{label}</p>
        <p className="text-sm font-semibold mt-0.5 leading-snug" style={{ color: '#111827' }}>{value}</p>
      </div>
    </div>
  );
}

export default function ProjectDetailModal({ project, onClose }: ProjectDetailModalProps) {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const deleteMutation = useMutation({
    mutationFn: () => researchProjectsApi.deleteProject(project!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast({ title: 'Project deleted', description: 'The project was deleted successfully.' });
      setShowDeleteConfirm(false);
      onClose();
    },
    onError: (err: Error) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' });
      setShowDeleteConfirm(false);
    },
  });

  const formatAmount = (amount: number | null | undefined) => {
    if (amount == null) return null;
    return `₹${Number(amount).toFixed(2)} Lakhs`;
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  };

  const isOngoing = project?.status?.toLowerCase() === 'ongoing';

  return (
    <AnimatePresence>
      {project && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
            onClick={onClose}
          />

          {/* Right-side panel */}
          <motion.div
            key="panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="relative w-full max-w-[480px] bg-white h-full overflow-y-auto shadow-2xl flex flex-col"
          >
            {/* Colored header */}
            <div
              className="px-6 py-5 sticky top-0 z-10"
              style={{
                background: isOngoing
                  ? 'linear-gradient(135deg, #14532d 0%, #16A34A 100%)'
                  : 'linear-gradient(135deg, #1e3a8a 0%, #2563EB 100%)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full"
                      style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }}
                    >
                      {isOngoing ? <Activity size={11} /> : <CheckCircle size={11} />}
                      {project.status}
                    </span>
                    {project.department && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.9)' }}>
                        {project.department}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-white leading-snug">{project.title}</h2>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close panel"
                  className="p-1.5 rounded-full transition-colors shrink-0 text-white/70 hover:text-white hover:bg-white/20"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-3 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InfoRow icon={User} label="Principal Investigator" value={project.principalInvestigator} />
                <InfoRow icon={Users} label="Co-Investigators" value={project.coPrincipalInvestigator} />
                <InfoRow icon={Building2} label="Funding Agency" value={project.fundingAgency} />
                <InfoRow icon={DollarSign} label="Sanctioned Amount" value={formatAmount(project.sanctionedAmount)} />
                <InfoRow icon={Calendar} label="Sanction Date" value={formatDate(project.startDate)} />
                <InfoRow icon={Clock} label="Duration" value={project.duration} />
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-3">
                {/* Admin CRUD buttons */}
                {hasRole('admin') && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => { navigate(`/research-project/${project.id}/edit`); onClose(); }}
                      className="flex-1 flex items-center justify-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg transition-colors border"
                      style={{ borderColor: '#FCD34D', color: '#92400E', backgroundColor: '#FFFBEB' }}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="flex-1 flex items-center justify-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg transition-colors border"
                      style={{ borderColor: '#FCA5A5', color: '#DC2626', backgroundColor: '#FEF2F2' }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-400">Click to view complete project details</p>
                  <Link
                    to={`/research-project/${project.id}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg transition-colors no-underline"
                    style={{ backgroundColor: '#2563EB', color: '#FFFFFF' }}
                  >
                    <ExternalLink size={14} /> View Full Details
                  </Link>
                </div>
              </div>

              {/* Delete Confirmation */}
              {showDeleteConfirm && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center">
                  <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(false)} />
                  <div className="relative bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm mx-4">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                        <Trash2 className="h-5 w-5 text-red-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">Delete Project</h3>
                        <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">"{project.title}"</p>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mb-5">
                      This will permanently delete the project. This action cannot be undone.
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50 transition font-medium"
                        onClick={() => setShowDeleteConfirm(false)}
                        disabled={deleteMutation.isPending}
                      >
                        Cancel
                      </button>
                      <button
                        className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition font-medium"
                        onClick={() => deleteMutation.mutate()}
                        disabled={deleteMutation.isPending}
                      >
                        {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

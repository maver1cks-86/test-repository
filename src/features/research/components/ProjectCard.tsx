import { motion } from 'framer-motion';
import { Calendar, DollarSign, Building2, User, Clock } from 'lucide-react';
import { ResearchProject } from '../services/researchApi';

interface ProjectCardProps {
  project: ResearchProject;
  onClick: (project: ResearchProject) => void;
}

export default function ProjectCard({ project, onClick }: ProjectCardProps) {
  const isOngoing = project.status?.toLowerCase() === 'ongoing';

  const formatAmount = (amount: number | null | undefined) => {
    if (amount == null) return '—';
    return `₹${Number(amount).toFixed(2)} L`;
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  };

  const startLabel = project.startDate ? formatDate(project.startDate) : null;
  const endLabel = (() => {
    if (isOngoing || !project.startDate) return isOngoing ? 'Ongoing' : '—';
    if (project.duration) {
      const months = parseInt(project.duration, 10);
      if (!isNaN(months)) {
        const start = new Date(project.startDate);
        if (!isNaN(start.getTime())) {
          const end = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
          return formatDate(end.toISOString());
        }
      }
    }
    return project.status?.toLowerCase() === 'ongoing' ? 'Ongoing' : 'Completed';
  })();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      whileHover={{ y: -4, boxShadow: '0 12px 32px rgba(0,0,0,0.12)' }}
      transition={{ duration: 0.2 }}
      onClick={() => onClick(project)}
      className="cursor-pointer rounded-2xl p-5 flex flex-col gap-3"
      style={{
        background: 'linear-gradient(135deg, #ffffff 0%, #f9fafb 100%)',
        boxShadow: '0 2px 12px rgba(0,0,0,0.07)',
        border: '1px solid #E5E7EB',
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-sm leading-snug text-gray-900 line-clamp-2 flex-1">
          {project.title}
        </h3>
        <span
          className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{
            backgroundColor: isOngoing ? '#DCFCE7' : '#DBEAFE',
            color: isOngoing ? '#16A34A' : '#2563EB',
          }}
        >
          {project.status}
        </span>
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        {project.principalInvestigator && (
          <div className="flex items-center gap-1.5 text-gray-600">
            <User size={12} className="shrink-0 text-gray-400" />
            <span className="truncate">{project.principalInvestigator}</span>
          </div>
        )}
        {project.fundingAgency && (
          <div className="flex items-center gap-1.5 text-gray-600">
            <Building2 size={12} className="shrink-0 text-gray-400" />
            <span className="truncate">{project.fundingAgency}</span>
          </div>
        )}
        {project.sanctionedAmount != null && (
          <div className="flex items-center gap-1.5 text-gray-600">
            <DollarSign size={12} className="shrink-0 text-gray-400" />
            <span>{formatAmount(project.sanctionedAmount)}</span>
          </div>
        )}
        {project.duration && (
          <div className="flex items-center gap-1.5 text-gray-600">
            <Clock size={12} className="shrink-0 text-gray-400" />
            <span>{project.duration}</span>
          </div>
        )}
      </div>

      {/* Timeline */}
      {startLabel && (
        <div className="flex items-center gap-2 text-xs text-gray-500 pt-1">
          <Calendar size={11} className="shrink-0 text-gray-400" />
          <span className="font-medium text-gray-700">{startLabel}</span>
          <div className="flex-1 h-px bg-gray-200 relative">
            <div
              className="absolute top-0 left-0 h-px"
              style={{ backgroundColor: isOngoing ? '#16A34A' : '#2563EB', width: '60%' }}
            />
          </div>
          <span className={`font-medium ${isOngoing ? 'text-green-600' : 'text-blue-600'}`}>
            {endLabel}
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-100">
        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
          {project.department || 'General'}
        </span>
        <span className="text-xs text-gray-400 hover:text-blue-600 transition-colors">
          View details →
        </span>
      </div>
    </motion.div>
  );
}

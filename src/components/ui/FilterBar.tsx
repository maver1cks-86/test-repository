import { Search, X } from "lucide-react";
import { ReactNode } from "react";

interface FilterOption {
  label: string;
  value: string;
}

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  placeholder: string;
  minWidth?: number;
}

export function FilterSelect({ value, onChange, options, placeholder, minWidth = 130 }: FilterSelectProps) {
  return (
    <div className="relative flex items-center" style={{ minWidth }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg text-sm border outline-none focus:ring-2 focus:ring-blue-200 transition-shadow appearance-none pr-8"
        style={{
          border: "1px solid #E5E7EB",
          backgroundColor: "#FFFFFF",
          color: value ? "#111827" : "#6B7280",
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 hover:bg-gray-200 transition-colors"
          title="Clear filter"
          aria-label="Clear filter"
        >
          <X size={12} style={{ color: "#6B7280" }} />
        </button>
      ) : (
        <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">▾</span>
      )}
    </div>
  );
}

interface FilterSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function FilterSearch({ value, onChange, placeholder = "Search..." }: FilterSearchProps) {
  return (
    <div className="relative flex-1 min-w-48">
      <Search
        size={15}
        className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: "#6B7280" }}
      />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pl-9 pr-4 py-2 rounded-lg text-sm border border-border bg-card text-foreground placeholder:text-muted-foreground/70 outline-none focus:ring-2 focus:ring-blue-200 transition-shadow"
      />
    </div>
  );
}

interface FilterBarProps {
  children: ReactNode;
}

export function FilterBar({ children }: FilterBarProps) {
  return (
    <div
      className="flex flex-wrap gap-3 p-4 rounded-xl"
      style={{
        backgroundColor: "#FFFFFF",
        border: "1px solid #E5E7EB",
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
    >
      {children}
    </div>
  );
}

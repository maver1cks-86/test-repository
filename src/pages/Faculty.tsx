import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Pencil } from "lucide-react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { FilterBar, FilterSearch, FilterSelect } from "@/components/ui/FilterBar";
import { PageWrapper, listItemVariants } from "@/components/ui/PageWrapper";

export default function Faculty() {
  const { hasRole } = useAuth();
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [sortBy, setSortBy] = useState<"name_asc" | "name_desc" | "dept_asc">("name_asc");

  const { data: facultyData, isLoading } = useQuery({
    queryKey: ["faculty-list"],
    queryFn: async () => {
      const response = await api.get<any>("/faculty?page=1&limit=1000", false);
      return response.data ?? [];
    },
  });

  // Extract unique departments from faculty
  const departments = useMemo(() => {
    if (!facultyData) return [];
    const deptSet = new Set<string>();
    facultyData.forEach((f: any) => {
      if (f.department) deptSet.add(f.department);
    });
    return Array.from(deptSet).sort();
  }, [facultyData]);

  // Filter faculty on client side
  const facultyList = useMemo(() => {
    if (!facultyData) return [];
    let result = [...facultyData];

    if (search) {
      const s = search.toLowerCase();
      result = result.filter((f: any) =>
        f.name?.toLowerCase().includes(s) ||
        f.designation?.toLowerCase().includes(s) ||
        f.specialization?.toLowerCase().includes(s)
      );
    }

    if (department) {
      result = result.filter((f: any) => f.department === department);
    }

    // Apply sorting
    result.sort((a: any, b: any) => {
      if (sortBy === "name_asc") return (a.name ?? "").localeCompare(b.name ?? "");
      if (sortBy === "name_desc") return (b.name ?? "").localeCompare(a.name ?? "");
      if (sortBy === "dept_asc") return (a.department ?? "").localeCompare(b.department ?? "");
      return 0;
    });

    return result;
  }, [facultyData, search, department, sortBy]);

  return (
    <PageWrapper>
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "#111827" }}>Faculty Directory</h1>
        <p className="text-sm mt-0.5" style={{ color: "#6B7280" }}>
          {facultyList.length} faculty member{facultyList.length !== 1 ? "s" : ""} found
        </p>
      </div>

      <FilterBar>
        <FilterSearch
          value={search}
          onChange={setSearch}
          placeholder="Search faculty by name, designation..."
        />
        <FilterSelect
          value={department}
          onChange={setDepartment}
          placeholder="All Departments"
          options={departments.map((d) => ({ label: d, value: d }))}
          minWidth={160}
        />
        <FilterSelect
          value={sortBy}
          onChange={(v) => setSortBy(v as typeof sortBy)}
          placeholder="Sort"
          options={[
            { label: "Name: A–Z", value: "name_asc" },
            { label: "Name: Z–A", value: "name_desc" },
            { label: "Department: A–Z", value: "dept_asc" },
          ]}
          minWidth={150}
        />
      </FilterBar>

      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-xl h-28 animate-pulse" style={{ backgroundColor: "#E5E7EB" }} />
          ))}
        </div>
      )}

      {!isLoading && facultyList.length === 0 && (
        <div className="text-center py-16">
          <Users size={48} className="mx-auto mb-4" style={{ color: "#E5E7EB" }} />
          <p className="font-medium" style={{ color: "#6B7280" }}>No faculty found</p>
          <p className="text-sm mt-1" style={{ color: "#9CA3AF" }}>Try adjusting your filters</p>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!isLoading && facultyList.length > 0 && (
          <motion.div
            key={`${search}-${department}`}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {facultyList.map((f: any, i: number) => (
              <motion.div key={f.id} custom={i} variants={listItemVariants} initial="hidden" animate="visible">
                <Card className="hover:shadow-md transition-shadow">
                  <CardContent className="p-5 flex items-start gap-4">
                    <Link to={`/faculty/${f.id}`} className="shrink-0">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={f.profile_image ?? undefined} />
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {f.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/faculty/${f.id}`}>
                        <p className="font-semibold truncate hover:text-primary transition-colors">{f.name}</p>
                      </Link>
                      <p className="text-sm text-muted-foreground">{f.designation ?? "Faculty"}</p>
                      <p className="text-xs text-muted-foreground mt-1">{f.department}</p>
                      {f.specialization && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          <Badge variant="outline" className="text-xs">{f.specialization}</Badge>
                        </div>
                      )}
                      {hasRole("admin") && (
                        <div className="mt-3">
                          <Button asChild size="sm" variant="outline" className="h-7 gap-1 text-xs border-amber-300 text-amber-700 hover:bg-amber-50">
                            <Link to={`/faculty/${f.id}`}>
                              <Pencil className="h-3 w-3" /> Edit Profile
                            </Link>
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}

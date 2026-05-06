import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { awardDetailPath } from "@/lib/routeConstants";
import { ArrowLeft, Trophy, GraduationCap, BookOpen, Building2 } from "lucide-react";

export default function PersonProfile() {
  const { id } = useParams();

  const { data: resp, isLoading } = useQuery({
    queryKey: ["person", id],
    queryFn: () =>
      axiosInstance.get<unknown, { success: boolean; data: any }>(`/v1/persons/${id}`),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-3xl">
        <div className="h-6 rounded w-32 animate-pulse bg-muted" />
        <div className="flex items-start gap-5">
          <div className="h-16 w-16 rounded-full animate-pulse bg-muted shrink-0" />
          <div className="flex-1 space-y-2 pt-2">
            <div className="h-7 rounded w-3/4 animate-pulse bg-muted" />
            <div className="h-4 rounded w-1/2 animate-pulse bg-muted" />
          </div>
        </div>
        <div className="h-48 rounded-xl animate-pulse bg-muted" />
      </div>
    );
  }

  const person = resp?.data;
  if (!person) {
    return (
      <div className="text-center py-16 max-w-3xl">
        <p className="text-muted-foreground">Person not found.</p>
        <Link to="/awards" className="text-primary mt-2 block text-sm">← Back to Awards</Link>
      </div>
    );
  }

  const initials = person.person_name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isFaculty = person.record_type === "Faculty";
  const achievements: any[] = person.achievements ?? [];

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        to="/awards"
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-4 w-4" /> Back to Awards
      </Link>

      {/* Header */}
      <div
        className="rounded-2xl p-6 flex items-start gap-5"
        style={{ background: isFaculty ? "linear-gradient(135deg,#fce7f3 0%,#fff 100%)" : "linear-gradient(135deg,#eff6ff 0%,#fff 100%)", border: "1px solid #E5E7EB" }}
      >
        <Avatar className="h-16 w-16 shrink-0">
          <AvatarFallback
            className="text-lg font-bold"
            style={{ backgroundColor: isFaculty ? "#BE185D" : "#2563EB", color: "#fff" }}
          >
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h1 className="text-2xl font-bold text-gray-900">{person.person_name}</h1>
            <Badge
              className="capitalize"
              style={{ backgroundColor: isFaculty ? "#FCE7F3" : "#DBEAFE", color: isFaculty ? "#BE185D" : "#2563EB", border: "none" }}
            >
              {person.record_type}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1">
            {person.roll_number && (
              <span className="flex items-center gap-1">
                <BookOpen size={13} className="shrink-0" /> {person.roll_number}
              </span>
            )}
            {person.branch && (
              <span className="flex items-center gap-1">
                <GraduationCap size={13} className="shrink-0" /> {person.branch}
              </span>
            )}
            {person.year_of_study && (
              <span className="flex items-center gap-1">Year: {person.year_of_study}</span>
            )}
            {person.department?.dept_name && (
              <span className="flex items-center gap-1">
                <Building2 size={13} className="shrink-0" /> {person.department.dept_name}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy size={16} className="text-amber-500" />
            Awards &amp; Achievements ({achievements.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {achievements.length === 0 && (
            <p className="text-sm text-muted-foreground">No awards or achievements recorded.</p>
          )}
          <div className="space-y-2">
            {achievements.map((a: any) => (
              <Link
                key={a.achievement_id}
                to={awardDetailPath(a.achievement_id)}
                className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <div
                  className="shrink-0 mt-0.5 flex items-center justify-center rounded-md"
                  style={{ width: 28, height: 28, backgroundColor: "#FFF7ED" }}
                >
                  <Trophy size={13} style={{ color: "#B45309" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 group-hover:text-blue-700 transition-colors leading-snug">
                    {a.achievement_title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {[a.academic_year, a.awarding_org_event, a.prize_award, a.category?.category_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

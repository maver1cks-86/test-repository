import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useAuth } from "@/hooks/useAuth";
import { MainLayout } from "@/components/layout/MainLayout";
import Index from "./pages/Index";
//import OngoingProjects from "./pages/OngoingProjects";
//import CompletedProjects from "./pages/CompletedProjects";
import DepartmentProjects from "./pages/DepartmentProjects";
import Analytics from "./pages/Analytics";
import Publications from "./pages/Publications";
import AddPublication from "./pages/AddPublication";
import PublicationDetail from "./pages/PublicationDetail";
import Faculty from "./pages/Faculty";
import FacultyProfile from "./pages/FacultyProfile";
import Patents from "./pages/Patents";
import IPAssets from "./pages/IPAssets";
import ResearchLabs from "./pages/ResearchLabs";
import Login from "./pages/Login";
import Register from "./pages/Register";
import PersonProfile from "./pages/PersonProfile";
import ResearchDashboard from "./features/research/pages/ResearchDashboard";
import Projects from "./pages/Projects";
import AddProject from "./pages/AddProject";
import EditProject from "./pages/EditProject";
import ProjectDetail from "./pages/ProjectDetail";
import Consultancy from "./pages/Consultancy";
import ConsultancyDetail from "./pages/ConsultancyDetail";
import ConsultancyAdd from "./pages/ConsultancyAdd";
import AcademicProjects from "./pages/AcademicProjects";
import AcademicProjectAdd from "./pages/AcademicProjectAdd";
import AcademicProjectDetail from "./pages/AcademicProjectDetail";
import AcademicProjectEdit from "./pages/AcademicProjectEdit";
import SearchResults from "./pages/SearchResults";
import Awards from "./pages/Awards";
import AwardsDetail from "./pages/AwardsDetail";
import AwardsAdd from "./pages/AwardsAdd";
import PublicationEdit from "./pages/PublicationEdit";
import Profile from "./pages/Profile";
import IPRPage from "./pages/IPR";
import IPRDetail from "./pages/IPRDetail";
import IPRAdd from "./pages/IPRAdd";
import NotFound from "./pages/NotFound";
import RpList from "./pages/rp/RpList";
import RpCreate from "./pages/rp/RpCreate";
import RpDetail from "./pages/rp/RpDetail";
import { ReactNode } from "react";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

function  AdminOrFacultyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin' && user.role !== 'faculty') return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AdminOrFacultyOrAccountsRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin' && user.role !== 'faculty' && user.role !== 'accounts') return <Navigate to="/" replace />;
  return <>{children}</>;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ""}>
      <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <MainLayout>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      {/*<Route path="/ongoing-projects" element={<OngoingProjects />} />*/}
                      {/*<Route path="/completed-projects" element={<CompletedProjects />} />*/}
                      <Route path="/department-projects" element={<DepartmentProjects />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route path="/publications" element={<Publications />} />
                      <Route path="/publications/add" element={<AdminRoute><AddPublication /></AdminRoute>} />
                      <Route path="/publications/:id/edit" element={<AdminRoute><PublicationEdit /></AdminRoute>} />
                      <Route path="/publications/:id" element={<PublicationDetail />} />
                      <Route path="/faculty" element={<Faculty />} />
                      <Route path="/faculty/:id" element={<FacultyProfile />} />
                      <Route path="/patents" element={<Patents />} />
                      <Route path="/ip-assets" element={<IPAssets />} />
                      <Route path="/research-labs" element={<ResearchLabs />} />
                      <Route path="/research" element={<ResearchDashboard />} />
                      <Route path="/research-project" element={<Projects />} />
                      <Route path="/research-project/add" element={<AdminRoute><AddProject /></AdminRoute>} />
                      <Route path="/research-project/:id/edit" element={<AdminRoute><EditProject /></AdminRoute>} />
                      <Route path="/research-project/:id" element={<ProjectDetail />} />
                      <Route path="/consultancy" element={<Consultancy />} />
                      <Route path="/consultancy-project" element={<Consultancy />} />
                      <Route path="/consultancy-project/add" element={<AdminRoute><ConsultancyAdd /></AdminRoute>} />
                      <Route path="/consultancy-project/:id/edit" element={<AdminRoute><ConsultancyAdd /></AdminRoute>} />
                      <Route path="/consultancy-project/:id" element={<ConsultancyDetail />} />
                      <Route path="/academic-projects" element={<AcademicProjects />} />
                      <Route path="/academic-projects/add" element={<AcademicProjectAdd />} />
                      <Route path="/academic-project/:id/edit" element={<AcademicProjectEdit />} />
                      <Route path="/academic-project/:id" element={<AcademicProjectDetail />} />
                      <Route path="/awards" element={<Awards />} />
                      <Route path="/awards/add" element={<AdminOrFacultyRoute><AwardsAdd /></AdminOrFacultyRoute>} />
                      <Route path="/awards/:id/edit" element={<AdminOrFacultyRoute><AwardsAdd /></AdminOrFacultyRoute>} />
                      <Route path="/awards/:id" element={<AwardsDetail />} />
                      <Route path="/ipr" element={<IPRPage />} />
                      <Route path="/ipr/add" element={<AdminRoute><IPRAdd /></AdminRoute>} />
                      <Route path="/ipr/:id/edit" element={<AdminRoute><IPRAdd /></AdminRoute>} />
                      <Route path="/ipr/:id" element={<IPRDetail />} />
                     <Route path="/rp" element={<RpList />} /> 
                      <Route path="/rp/add" element={<AdminOrFacultyRoute><RpCreate /></AdminOrFacultyRoute>} />
                      <Route path="/rp/:id/edit" element={<AdminOrFacultyRoute><RpCreate /></AdminOrFacultyRoute>} />
                      <Route path="/rp/:id" element={<RpDetail />} />
                      <Route path="/search" element={<SearchResults />} />
                      <Route path="/persons/:id" element={<PersonProfile />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </MainLayout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      </TooltipProvider>
    </GoogleOAuthProvider>
  </QueryClientProvider>
);

export default App;

import { createRouter, createWebHistory } from "vue-router";
import { checkAdminSession, hasAdminSession } from "../adminSession";
import { loadSite } from "../siteContent";
import Home from "../views/Home.vue";

const collection = () => import("../views/AdminCollection.vue");
const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    const target = to.hash && document.getElementById(to.hash.slice(1));
    return target ? { el: target, top: 96 } : { top: 0 };
  },
  routes: [
    { path: "/", name: "Home", component: Home, meta: { title: "Home" } },
    { path: "/about", name: "About", component: () => import("../views/About.vue"), meta: { title: "About" } },
    { path: "/projects", name: "Projects", component: () => import("../views/Projects.vue"), meta: { title: "Projects" } },
    { path: "/projects/:slug", name: "ProjectDetail", component: () => import("../views/ProjectDetail.vue"), meta: { title: "Project" } },
    { path: "/resume", name: "Resume", component: () => import("../views/Resume.vue"), meta: { title: "Résumé" } },
    { path: "/experience", name: "Experience", component: () => import("../views/Experience.vue"), meta: { title: "Experience" } },
    { path: "/skills", name: "Skills", component: () => import("../views/Skills.vue"), meta: { title: "Skills" } },
    { path: "/education", name: "Education", component: () => import("../views/Education.vue"), meta: { title: "Qualifications" } },
    { path: "/interests", name: "Interests", component: () => import("../views/Interests.vue"), meta: { title: "Interests" } },
    { path: "/contact", name: "Contact", component: () => import("../views/Contact.vue"), meta: { title: "Contact" } },
    { path: "/admin/login", name: "AdminLogin", component: () => import("../views/AdminLogin.vue"), meta: { title: "Admin sign-in", private: true } },
    {
      path: "/admin", component: () => import("../layouts/AdminLayout.vue"), meta: { requiresAuth: true, private: true, title: "Portfolio CMS" },
      children: [
        { path: "", name: "AdminDashboard", component: () => import("../views/AdminDashboard.vue") },
        { path: "profile", name: "AdminProfile", component: () => import("../views/AdminProfile.vue") },
        { path: "projects", name: "AdminProjects", component: () => import("../views/AdminProjects.vue") },
        { path: "skills", name: "AdminSkills", component: collection, props: { resource: "skills", title: "Skills" } },
        { path: "education", name: "AdminEducation", component: collection, props: { resource: "education", title: "Education" } },
        { path: "experience", name: "AdminExperience", component: collection, props: { resource: "experience", title: "Experience" } },
        { path: "interests", name: "AdminInterests", component: collection, props: { resource: "interests", title: "Interests" } },
        { path: "certifications", name: "AdminCertifications", component: collection, props: { resource: "certifications", title: "Certifications" } },
        { path: "messages", name: "AdminMessages", component: () => import("../views/AdminMessages.vue") },
        { path: "media", name: "AdminMedia", component: () => import("../views/AdminAssets.vue"), props: { mode: "media" } },
        { path: "resume", name: "AdminResume", component: () => import("../views/AdminAssets.vue"), props: { mode: "resume" } },
        { path: "settings", name: "AdminSettings", component: () => import("../views/AdminSettings.vue"), props: { mode: "site" } },
        { path: "seo", name: "AdminSeo", component: () => import("../views/AdminSettings.vue"), props: { mode: "seo" } },
        { path: "security", name: "AdminSecurity", component: () => import("../views/AdminSecurity.vue") },
      ],
    },
    { path: "/:pathMatch(.*)*", name: "NotFound", component: () => import("../views/NotFound.vue"), meta: { title: "Page not found" } },
  ],
});
router.beforeEach(async (to, from) => {
  if (to.meta.requiresAuth) {
    if (!hasAdminSession()) return { name: "AdminLogin" };
    if (!from.meta.requiresAuth && from.name !== "AdminLogin" && !await checkAdminSession().catch(() => true)) return { name: "AdminLogin" };
  }
  return true;
});
router.afterEach((to, from, failure) => {
  if (failure) return;
  if (!to.meta.private) void loadSite();
  if (from.name && to.path !== from.path) requestAnimationFrame(() => {
    document.getElementById(to.meta.requiresAuth ? "admin-main" : "main-content")?.focus({ preventScroll: true });
  });
});
export default router;

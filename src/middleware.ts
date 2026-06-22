import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/api/stories/:path*",
    "/api/analytics/:path*",
    "/api/workflows/:path*",
    "/api/channels/:path*",
    "/api/schedules/:path*",
    "/api/notifications/:path*",
    "/api/admin/:path*",
  ],
};

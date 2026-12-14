// Auth.js handles its own endpoints (session, CSRF token, sign-out, ...) here.
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;

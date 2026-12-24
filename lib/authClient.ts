import { createAuthClient } from "better-auth/react";

const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(
  /\/+$/,
  ""
);

export const authClient = createAuthClient({
  baseURL: apiBase,
});
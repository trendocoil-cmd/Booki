export const RESERVED = new Set(["c", "api", "cron", "webhook", 
  "login", "signup", "logout", "dashboard", "onboarding", "api", "admin", "app", "pricing",
  "about", "contact", "privacy", "terms", "help", "support", "settings", "book", "b", "w", "me", "accessibility", "_next", "static",
]);

export function cleanSlug(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

export function isValidSlug(s: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s) && !RESERVED.has(s);
}

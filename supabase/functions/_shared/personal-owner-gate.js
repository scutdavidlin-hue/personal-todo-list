// Receives only a subject verified by the provider's auth service.
export function ownerAccess(subject, configuredOwner) {
  if (typeof configuredOwner !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(configuredOwner)) {
    return { status: 503, code: "OWNER_NOT_CONFIGURED" };
  }
  if (typeof subject !== "string" || !subject) return { status: 401, code: "AUTH_REQUIRED" };
  if (subject !== configuredOwner) return { status: 403, code: "OWNER_REQUIRED" };
  return null;
}

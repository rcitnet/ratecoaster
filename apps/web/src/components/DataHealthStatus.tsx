import { apiFetch } from "@/lib/api";

type DataHealth = { issues: Array<{ key: string; message: string }> };

/** The same checks the hourly alert email uses, live. */
export async function DataHealthStatus() {
  const health = await apiFetch<DataHealth | null>("/v1/admin/data-health", null);
  if (!health) {
    return <div className="notice notice-warn" style={{ marginTop: 20 }} role="alert">Data checks are unavailable. Check the API.</div>;
  }
  if (health.issues.length === 0) {
    return <div className="notice" style={{ marginTop: 20 }}><b>All collected data looks healthy.</b></div>;
  }
  return (
    <div className="notice notice-warn" style={{ marginTop: 20 }} role="alert">
      <b>Collected data needs attention</b>
      <ul>{health.issues.map((issue) => <li key={issue.key}>{issue.message}</li>)}</ul>
    </div>
  );
}

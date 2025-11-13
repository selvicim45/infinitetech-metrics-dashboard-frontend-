  import RagMetricsDashboard from "@/components/RagMetricsDashboard";

  export default function Page() {
    // Prefer pulling base URL from env, but the component also has a default.
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
    return <RagMetricsDashboard baseUrl={baseUrl} />;
  }

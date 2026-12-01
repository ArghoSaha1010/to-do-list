const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api${path}`, {
      ...options,
      cache: 'no-store',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Unable to reach the server. Please try again shortly.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message || 'Something went wrong. Please try again.');
  return body as T;
}

export type TodoTask = { _id: string; title: string; description: string; completed: boolean; completedAt?: string | null; position: number; createdAt: string };
export type TodoGroup = { _id: string; title: string; description: string; pinned: boolean; sourceGroup?: string | null; tasks: TodoTask[]; updatedAt: string };

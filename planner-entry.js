
export async function openPlanner(location, client, transientStorage) {
  const query = new URLSearchParams(location.search || '');
  const hash = new URLSearchParams((location.hash || '').replace(/^#/, ''));
  const callback = hash.has('access_token') || hash.has('refresh_token');
  let retry = query.has('error') || hash.has('error') || query.has('code');
  if (callback) {
    try {
      if (!client.isConfigured() || !client.consumeAuthRedirect() || !await client.getUser()) throw new Error('Invalid login callback');
      await client.finalizeGoogleTasksConnection();
    } catch {
      retry = true;
    }
  }
  if (callback || retry) {
    try { transientStorage?.removeItem('personal-os-planner-return-v1'); } catch {}
  }
  location.replace('./planner/' + (retry ? '?login=retry' : ''));
}

if (typeof document !== 'undefined') {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  if (hash.has('access_token') || hash.has('refresh_token')) {
    const { TaskCloudClient } = await import('./src/cloud-client.js');
    await openPlanner(window.location, new TaskCloudClient(window.TASK_SYNC_CONFIG || {}), window.sessionStorage);
  } else {
    await openPlanner(window.location, null, window.sessionStorage);
  }
}

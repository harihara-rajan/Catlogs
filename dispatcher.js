// Starts the GitHub data job (.github/workflows/arrivals.yml) every 2 hours, because GitHub's own
// timer skips runs when it's busy (once for 21 hours). Needs a fine-grained GitHub token limited to
// this repository with "Actions: read and write", on Render as GITHUB_DISPATCH_TOKEN; without it
// this does nothing and GitHub's timer alone runs the job.

const REPO = process.env.GITHUB_REPO || 'harihara-rajan/Catlogs';
const WORKFLOW = 'arrivals.yml';
const EVERY = 2 * 3600 * 1000;
const TOKEN = process.env.GITHUB_DISPATCH_TOKEN || '';

const state = { enabled: !!TOKEN, last: null };

// Starts a workflow (by default the data job), with optional inputs.
async function dispatch(reason, workflow = WORKFLOW, inputs = null) {
  if (!TOKEN) return;
  const at = new Date().toISOString();
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'tamil-ott-catalogs',
      },
      body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' }),
      signal: AbortSignal.timeout(20000),
    });
    if (workflow === WORKFLOW) state.last = { at, reason, status: res.status, ok: res.status === 204 };
    if (res.status !== 204) console.error(`starting the GitHub job failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  } catch (e) {
    if (workflow === WORKFLOW) state.last = { at, reason, ok: false, error: e.message };
    console.error('starting the GitHub job failed:', e.message);
  }
}

function start() {
  if (!TOKEN) return;
  setTimeout(() => dispatch('start-up'), 5 * 60 * 1000);
  setInterval(() => dispatch('every 2 hours'), EVERY);
}

const status = () => ({ enabled: state.enabled, every: '2 hours', last: state.last });

module.exports = { start, status, dispatch };

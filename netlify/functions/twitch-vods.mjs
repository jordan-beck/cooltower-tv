// ═══════════════════════════════════════════════════════════════
// /api/twitch-vods — recent Twitch VODs for the offline gallery
// ═══════════════════════════════════════════════════════════════
// Runs on Netlify, not in the browser, so the Twitch client secret never
// reaches visitors. Credentials come from Netlify environment variables:
//   TWITCH_CLIENT_ID      — from dev.twitch.tv → Your Console → your app
//   TWITCH_CLIENT_SECRET  — same place ("New Secret")
//   TWITCH_USER           — optional, defaults to 'oddlysuggestive'
//
// Takes no input from the request, so it can't be used as an open proxy:
// it only ever returns the latest archive VODs for TWITCH_USER.
// Responses are cached on Netlify's CDN for 5 minutes, so Twitch is called
// at most a few times an hour no matter how many people visit.

const VOD_COUNT = 8;

let appToken = null;          // reused while this function instance stays warm
let appTokenExpires = 0;

async function getAppToken(clientId, clientSecret) {
  if (appToken && Date.now() < appTokenExpires) return appToken;

  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
    }),
  });
  if (!res.ok) throw new Error(`Twitch token request failed: ${res.status}`);

  const { access_token, expires_in } = await res.json();
  appToken = access_token;
  appTokenExpires = Date.now() + Math.max(0, (expires_in - 300)) * 1000; // refresh 5 min early
  return appToken;
}

async function helix(path, clientId, token) {
  const res = await fetch(`https://api.twitch.tv/helix/${path}`, {
    headers: { 'Client-Id': clientId, Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) appToken = null; // token revoked/expired — get a new one next time
  if (!res.ok) throw new Error(`Twitch API ${path.split('?')[0]} failed: ${res.status}`);
  return res.json();
}

function json(body, status, cacheSeconds) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      // Netlify CDN caches the response; browsers always revalidate
      'Netlify-CDN-Cache-Control': cacheSeconds
        ? `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}`
        : 'no-store',
    },
  });
}

export default async () => {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  const login = process.env.TWITCH_USER || 'oddlysuggestive';

  if (!clientId || !clientSecret) {
    console.error('twitch-vods: TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET are not set in Netlify');
    return json({ videos: [], error: 'not-configured' }, 500, 0);
  }

  try {
    const token = await getAppToken(clientId, clientSecret);
    const { data: [user] = [] } = await helix(`users?login=${encodeURIComponent(login)}`, clientId, token);
    if (!user) return json({ videos: [] }, 200, 300);

    const { data: videos = [] } = await helix(
      `videos?user_id=${user.id}&type=archive&first=${VOD_COUNT}`, clientId, token,
    );

    return json({
      videos: videos.map(v => ({
        id: v.id,
        url: v.url,
        title: v.title,
        thumbnail: v.thumbnail_url.replace('%{width}', '480').replace('%{height}', '270'),
      })),
    }, 200, 300);
  } catch (err) {
    console.error('twitch-vods:', err.message);
    return json({ videos: [], error: 'twitch-unavailable' }, 502, 0);
  }
};

export const config = { path: '/api/twitch-vods' };

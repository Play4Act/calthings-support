# calthings-support

Astro landing page and support site for CalThings, deployed on Cloudflare Pages.

## Android waitlist setup

`POST /api/android-waitlist` stores signups in a Cloudflare KV namespace bound as `ANDROID_WAITLIST`.

To enable it in production:

1. Create a KV namespace (for example `calthings-android-waitlist`) in Cloudflare.
2. In the Cloudflare Pages project settings, add a KV namespace binding named `ANDROID_WAITLIST` for production (and preview, if desired).
3. Redeploy the site.

Until the binding exists, the landing page still renders and the form shows the localized “waitlist unavailable” message instead of losing the user’s input silently.

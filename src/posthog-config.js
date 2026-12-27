/* PostHog project API key (phc_…): public ingest key, safe to ship in
   the app — it can only send events, never read data (docs/ANALYTICS.md).
   Analytics stays opt-in: nothing is collected before an explicit yes.
   Empty key = analytics fully off, no banner, no queue, no network.
   host: https://us.i.posthog.com or https://eu.i.posthog.com. */
window.POSTHOG = { key: 'phc_o7722xNbTQPs4XNQUAbaRKUdcrzEr3NpWwgrEuAXfwyk', host: 'https://us.i.posthog.com' };

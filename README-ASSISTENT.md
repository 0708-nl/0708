# 0708 assistent

The site-wide assistant widget is loaded by the current redesigned site's script and uses the Vercel function at `/api/assistant`. It stays hidden and sends no OpenAI requests until explicitly enabled with a key.

## Vercel environment variables

Add these in **Vercel → Project → Settings → Environment Variables**:

- `ASSISTANT_ENABLED` — `true` to activate chat; leave unset or `false` until ready.
- `OPENAI_API_KEY` — required for activation; use a dedicated OpenAI API project key with appropriate permissions and spending controls. Keep the key server-side.
- `OPENAI_MODEL` — optional; defaults to `gpt-4.1-mini`.
- `ASSISTANT_ALLOWED_ORIGINS` — comma-separated exact extra origins. The production 0708 domains are allowed by default. For preview testing add the exact Vercel Preview URL's origin (scheme and hostname, no path or trailing slash).

Set variables for Preview first, redeploy, and open the exact allowed origin. Never commit the API key or place it in browser JavaScript. Keep the feature disabled until you are ready to pay for requests; a ChatGPT subscription does not include usage of the API.

## Safety and cost

The assistant is limited to 1,500 characters per user turn, recent conversation history, 500 output tokens, request size, and a best-effort per-instance request limit. This rate limit is not a distributed spending cap and the origin checks are not user authentication. Before opening the feature to the public, configure an appropriate Vercel firewall/rate-limit rule and monitor API project spending. To disable the public feature, unset or set `ASSISTANT_ENABLED=false` and redeploy.

The visitor is told before using chat that messages go to OpenAI. Use `store: false`; the site does not store transcripts in its own database or browser storage. The hosting and AI providers may process request data under their policies.

## What the assistant knows

The system prompt contains verified facts and official links from the 0708 website. It reads the redesigned site's release function and falls back to the same saved release catalogue, clearly identifying when that list may be out of date. It does not invent upcoming shows, ticket links, prices, booking availability, precise streaming counts, or private details. Business enquiries go to contact@0708.nl.

## Testing

1. Run `npm run check` and `npm run test:assistant` (mocked network calls; no paid API requests).
2. Run `npm start` for the local preview. The assistant status is `GET /api/assistant`. If disabled, it returns `{"enabled":false}`; the launcher stays hidden.
3. Deploy the branch to a Vercel Preview, add the Preview variables above, and redeploy. Verify chat on Home, Music and About. Test one question and follow-up, and an unknown event question.
4. Only after approving live behavior, security/usage limits, and privacy disclosure, enable the Production variables and deploy. Without them the redesigned site remains usable and chat stays hidden.

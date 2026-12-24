# 0708 assistent

The site-wide assistant widget is loaded by `script.js` and uses the Vercel function at `/api/assistant`.

## Vercel environment variables

Add these in **Vercel → Project → Settings → Environment Variables**:

- `OPENAI_API_KEY` — required; create an API key in the OpenAI platform.
- `OPENAI_MODEL` — optional; defaults to `gpt-4.1-mini`.
- `ASSISTANT_ALLOWED_ORIGINS` — optional comma-separated exact origins. The defaults allow the production domain and localhost. Add your exact Vercel Preview origin here when testing a preview deployment.

Set the variables for Preview first. Redeploy the preview after adding them. Do not put the API key in browser JavaScript or commit it to GitHub.

## What the assistant knows

The system prompt contains verified facts and official links from the 0708 website. It also reads the current release catalogue through the existing Spotify release function, so release answers can stay up to date.

It intentionally does not invent upcoming shows, ticket links, prices, booking availability, exact stream counts or private biography details. Business enquiries go to contact@0708.nl.

## Testing

1. Deploy the `feature/0708-assistent` branch to a Vercel Preview.
2. Add `OPENAI_API_KEY` to the Preview environment and redeploy.
3. Open the preview URL and test the floating **Ask 0708** button on Home, Music and About.
4. Ask about the artist, genres, music links and current releases.
5. Check that unknown event questions are referred to contact@0708.nl rather than guessed.

The chat does not save conversations in local storage or a database. Messages are sent to the OpenAI API to generate responses. Before enabling the assistant on the production domain, update the site's privacy policy to explain this processing and link to the applicable provider privacy information.

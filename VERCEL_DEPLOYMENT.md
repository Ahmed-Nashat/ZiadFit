# Deploying ZiadFit on Vercel

Import the repository as one Vercel project with the repository root as the project root. `vercel.json` builds the backend and frontend and serves the frontend from `landing-page/dist`. The API is available under `/api`; the frontend uses that same-origin prefix in production. The local development API continues to use port 3000.

## Required environment variables

Configure the values already used by the backend in the Vercel project settings for the target environment. Do not commit secret values:

- `DB_URI`, `REDIS_URI`
- `APP_EMAIL`, `APP_PASSWORD`
- `HASH_SALT`, `ENC_ALGO`, `KEY`, `IV_LENGTH`
- `ADMIN_ACCESS_SECRET_KEY`, `ADMIN_REFRESH_SECRET_KEY`, `USER_ACCESS_SECRET_KEY`, `USER_REFRESH_SECRET_KEY`
- `ACCESS_EX`, `REFRESH_EX`, `MAX_RETRIES`, `MAX_SEND_RETRIES`
- `CRON_SECRET`: a new long random secret for the reminder endpoint. Vercel sends it as a bearer token when invoking the cron job.

Use the same encryption configuration as the target database, otherwise existing encrypted information cannot be decrypted. Configure Atlas network access and the Redis service for the deployment environment. Choose a function region close to the database to reduce latency. Do not set `VITE_API_URL` for this single-project setup; if it is set, it overrides the same-origin API prefix.

The cron runs hourly in production, checks subscriptions ending within seven days, and uses existing database claims to avoid duplicate sends. This frequency requires a Vercel plan that supports hourly cron jobs. The endpoint rejects requests without the correct `CRON_SECRET`. Local `npm run start:dev` continues to run the existing in-process scheduler.

## Before going live

1. Deploy to a preview or test environment using a separate test database and Redis instance.
2. Verify direct navigation to `/login`, `/account`, and the coach dashboard, and verify login, signup, payment proof, workout logging, and session refresh.
3. Verify a real reminder arrives and that repeated cron invocations do not duplicate it. The Vercel cron targets production deployments.
4. Vercel Functions have a 4.5 MB request-body limit; the existing signup limit is 3 MB including the encoded image. Test with realistic payment-proof files.
5. Monitor function logs, database connection usage, Redis availability, and email delivery. No deployment has been performed by adding this configuration.

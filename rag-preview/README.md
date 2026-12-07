# Abqari AI — isolated memory preview

Cloudflare Worker: abqari-memory-review
Production branch: abqari-v2-avatar
Build root: rag-preview
Deploy command: npx wrangler deploy

This private experimental worker is separate from abqari-ai-server. The /health endpoint reports whether required configuration is present without exposing secrets. The /memory-rag endpoint rejects requests until its required runtime secrets and rate limiter are configured.

After the first successful deployment, add GROQ_API_KEY and RAG_PREVIEW_TOKEN as encrypted runtime secrets in the new Worker's Settings > Variables and Secrets. RAG_PREVIEW_TOKEN must be a privately generated random value of at least 24 characters. Do not put either value in Git, build logs, screenshots, or chat. RAG_ENABLED and RAG_LIMITER are configured by wrangler.toml. Do not alter the existing chat Worker's settings.

The endpoint must be tested with real upstream model calls before enabling the optional client integration. Passing mock tests is not proof of semantic accuracy. The preview selects existing source evidence, not an unrestricted generated religious answer.

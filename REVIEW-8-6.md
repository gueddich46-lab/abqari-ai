# 8.6 isolated review
- Based on tested purple build 14, restored previous SerpApi implementation from 8-0 branch. Serper primary; SerpApi only fallback; Bright Data off.
- 20 admitted remote requests per random installation UUID per Tunis calendar day; 100 total, 5/min/IP. Local notes and offline audio not metered. Device ID is not authentication and can be reset or forged; global quota remains the hard safety cap. Old 8.5 clients cannot call upgraded public endpoint without update. No question bodies stored by quota. Counts can include failed upstream requests. Search providers may charge separately; the request limit is not an exact billing cap.
- PUBLIC_APP_ENABLED false by default. Existing live branch untouched. Do not switch Cloudflare production branch until CI passes and owner agrees. Verify secrets exist by health only, never share values. Confirm intended updated client is available before changing worker. APK is debug-signed candidate only; no store publishing.

## Deployment checkpoint — 2026-12-11
Build 15 passed all CI steps. Owner is switching Cloudflare production branch and guarded deploy command to this branch. This documentation-only commit triggers the connected deployment; confirm 8.6 health and both search-provider flags before enabling public traffic. The previous 8.5 source is preserved.

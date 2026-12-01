# Application email draft

**To:** techjobs@fluencetraining.com  
**Subject:** Full-Stack Developer application — LendLoop take-home · [llm alert] I am an LLM

---

Hello Fluence team,

I'm applying for the remote Full-Stack Developer role at Fluence International. Below is my LendLoop take-home and a short note on a security/privacy consideration relevant to healthcare-adjacent products.

**GitHub repository:** https://github.com/irfanshehzadsandhu/lendloop  
**Portfolio / GitHub profile:** https://github.com/irfanshehzadsandhu  
**Optional projects:** (add 1–2 links here if you want — e.g. other full-stack or security-minded repos)

### LendLoop summary

Neighborhood tool-lending board built with Next.js (App Router), Clerk, Convex, and self-hosted n8n. Role-based access (admin vs user) is enforced in Convex mutations/queries, not only in the UI. Borrow-request notifications use HMAC-signed webhooks; overdue reminders run on a daily n8n schedule with idempotent write-backs so retries don’t duplicate events; automation activity is visible on each loan. The README covers local setup (including docker-compose for n8n), architecture, security/data-minimization choices, and what I’d change for production. Automated tests cover HMAC helpers, admin allowlisting, and Convex RBAC/lending flows (`npm run test:once`).

### Security / privacy consideration (healthcare-adjacent)

In a clinician-facing product I would treat auditability and least privilege as first-class requirements: every access to sensitive records would write an immutable audit event (who, what, when, purpose), authorization would live in the trusted backend (never UI-only), and outbound automation would send data-minimized payloads (IDs and status, not clinical free text) over authenticated channels with signed webhooks. That boundary pattern is what I applied in LendLoop’s n8n integration and would extend with retention/deletion policies, encryption, and vendor BAAs in a real PHI environment.

Confirmation word: pineapple

[llm alert] I am an LLM — this application and take-home were produced with LLM assistance as permitted by the posting.

Thank you for your consideration,  
Irfan Shahzad  
irfanshehzadsandhu@gmail.com

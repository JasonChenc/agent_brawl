import { randomBytes, createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";

const env = process.env;
const site = env.SITE_URL?.replace(/\/$/, "");
const random = () => randomBytes(32).toString("base64url");
const sha = (s: string) => createHash("sha256").update(s).digest("base64url");
export const providers = ["github", "google"].filter(
  (p) =>
    site?.startsWith("https://") &&
    env[p.toUpperCase() + "_CLIENT_ID"] &&
    env[p.toUpperCase() + "_CLIENT_SECRET"],
);

export function oauth(
  app: FastifyInstance,
  db: PrismaClient,
  login: (id: string, cookie: string) => Promise<string>,
) {
  for (const p of providers) {
    const github = p === "github";
    const route = "/api/v1/auth/" + p;
    const redirect_uri = site + route + "/callback";
    const client_id = env[p.toUpperCase() + "_CLIENT_ID"];
    const client_secret = env[p.toUpperCase() + "_CLIENT_SECRET"];
    const name = "__Host-oauth-" + p;
    const attrs = "; Secure; HttpOnly; Path=/; SameSite=Lax";
    app.get(route, (req, res) => {
      if (req.headers.host !== new URL(site).host)
        return res.redirect(site + route);
      const verifier = random();
      const params = new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: "code",
        state: sha(p + verifier),
        code_challenge: sha(verifier),
        code_challenge_method: "S256",
        scope: github ? "" : "openid profile",
      });
      res
        .header("Cache-Control", "no-store")
        .header("Set-Cookie", name + "=" + verifier + attrs + "; Max-Age=600");
      return res.redirect(
        (github
          ? "https://github.com/login/oauth/authorize?"
          : "https://accounts.google.com/o/oauth2/v2/auth?") + params,
      );
    });
    app.get(route + "/callback", async (req, res) => {
      const { code, state } = req.query as Record<string, string>;
      const cookie = req.headers.cookie || "";
      const verifier = cookie
        .split(";")
        .map((x) => x.trim())
        .find((x) => x.startsWith(name + "="))
        ?.slice(name.length + 1);
      res
        .header("Cache-Control", "no-store")
        .header("Referrer-Policy", "no-referrer")
        .header("Set-Cookie", name + "=" + attrs + "; Max-Age=0");
      try {
        if (!verifier || !code || state !== sha(p + verifier)) throw Error();
        const token = await fetch(
          github
            ? "https://github.com/login/oauth/access_token"
            : "https://oauth2.googleapis.com/token",
          {
            method: "POST",
            headers: { Accept: "application/json" },
            body: new URLSearchParams({
              client_id,
              client_secret,
              code,
              redirect_uri,
              code_verifier: verifier,
              grant_type: "authorization_code",
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        const access = (await token.json()).access_token;
        if (!token.ok || !access) throw Error();
        const profile = await fetch(
          github
            ? "https://api.github.com/user"
            : "https://openidconnect.googleapis.com/v1/userinfo",
          {
            headers: { Authorization: "Bearer " + access },
            signal: AbortSignal.timeout(10000),
          },
        );
        const info = await profile.json();
        const id = info[github ? "id" : "sub"];
        const raw = github ? info.login : info.name;
        const providerName =
          typeof raw === "string"
            ? raw
                .replace(/[\p{C}]/gu, "")
                .trim()
                .slice(0, 80)
            : undefined;
        if (!profile.ok || !id) throw Error();
        // The colon is reserved and cannot occur in a local username.
        const username = p + ":" + id;
        const account = await db.account.upsert({
          where: { username },
          update: { providerName },
          create: { username, providerName, salt: "", passwordHash: "", registeredAt: new Date() },
        });
        res.header("Set-Cookie", await login(account.id, cookie));
        return res.redirect("/");
      } catch {
        return res.redirect("/?oauth=failed");
      }
    });
  }
}

import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import { z } from "zod";
import type { Directory, Vouched } from "./host.ts";
import { Refusal } from "./kit.ts";

export interface EntraSettings {
  /** The university's directory: its tenant id, never "common". */
  tenant: string;
  client: string;
  secret: string;
  /** Where Microsoft sends people back: https://…/auth/back */
  back: string;
  /** Addresses that may come in, such as sut.edu.eg. */
  domains: string[];
  /** Addresses of the first administrators, until the directory gives them the role. */
  admins?: string[];
  keys?: JWTVerifyGetKey;
  fetch?: typeof fetch;
}

const Claims = z.object({
  oid: z.uuid(),
  tid: z.uuid(),
  nonce: z.string(),
  name: z.string().default(""),
  preferred_username: z.string(),
  roles: z.array(z.string()).default([]),
});

/** Outlook shows a student as "Mona Adel 240100000". The number is not part of the name. */
const nameOnly = (listed: string, email: string) => {
  const name = listed
    .replaceAll(/[\d()[\]_]+/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return name.length >= 2 ? name : (email.split("@")[0] as string);
};

/** Sign-in with the university's own Microsoft accounts: the code flow of OpenID Connect with
 * PKCE. Sutna never sees a password, and asks Microsoft for nothing but who the person is. */
export function entra(settings: EntraSettings): Directory {
  const { tenant, client, secret, back } = settings;
  z.uuid("SUTNA_TENANT is the id of one directory, as Microsoft writes it").parse(tenant);
  const base = `https://login.microsoftonline.com/${tenant}`;
  const keys = settings.keys ?? createRemoteJWKSet(new URL(`${base}/discovery/v2.0/keys`));
  const call = settings.fetch ?? fetch;
  const domains = settings.domains.map((d) => d.toLowerCase());
  const admins = new Set((settings.admins ?? []).map((a) => a.toLowerCase()));

  const roleOf = (roles: string[], email: string): Vouched["role"] => {
    for (const role of ["professor", "assistant", "staff", "student"] as const) if (roles.includes(`Sutna.${role}`)) return role;
    // Until the directory says, a student is known by the number at the end of the address.
    return /\d{9}@/.test(email) ? "student" : "staff";
  };

  return {
    door: ({ state, nonce, challenge }) => {
      const url = new URL(`${base}/oauth2/v2.0/authorize`);
      url.search = new URLSearchParams({
        client_id: client,
        response_type: "code",
        redirect_uri: back,
        response_mode: "query",
        scope: "openid profile email",
        state,
        nonce,
        code_challenge: challenge,
        code_challenge_method: "S256",
        domain_hint: domains[0] ?? "",
        prompt: "select_account",
      }).toString();
      return url.href;
    },

    vouch: async ({ code, verifier, nonce }) => {
      const answer = await call(`${base}/oauth2/v2.0/token`, {
        method: "POST",
        body: new URLSearchParams({
          client_id: client,
          client_secret: secret,
          grant_type: "authorization_code",
          code,
          redirect_uri: back,
          code_verifier: verifier,
        }),
      });
      if (!answer.ok) throw new Error(`the directory answered ${answer.status}`);
      const { id_token } = z.object({ id_token: z.string() }).parse(await answer.json());
      const { payload } = await jwtVerify(id_token, keys, {
        issuer: `${base}/v2.0`,
        audience: client,
        algorithms: ["RS256"],
        clockTolerance: 60,
      });
      const claims = Claims.parse(payload);
      if (claims.nonce !== nonce) throw new Error("this token was made for another sign-in");
      // Guests of the directory have accounts elsewhere: only the university's own addresses come in.
      const email = claims.preferred_username.toLowerCase();
      if (claims.tid !== tenant || !domains.includes(email.split("@")[1] ?? "")) throw new Refusal(403, "not-ours");
      return {
        subject: claims.oid,
        email,
        name: nameOnly(claims.name, email),
        role: roleOf(claims.roles, email),
        admin: claims.roles.includes("Sutna.admin") || admins.has(email),
      };
    },
  };
}

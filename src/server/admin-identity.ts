import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

export const owner = 'austin@designxdevelop.com'
const issuer = 'https://designxdevelop.cloudflareaccess.com'
const audience = 'b471196f4143fbfa16dd2cdab9b1bfdd30d18f333bdc55df5b4728d2c4bd3cca'
const keys = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'))

export async function verifyOwner(request: Request, resolveKey: JWTVerifyGetKey = keys) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return false
  try {
    const { payload } = await jwtVerify(token, resolveKey, {
      issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'sub', 'iat'],
    })
    return payload.type === 'app' && payload.email === owner && Boolean(payload.sub)
  } catch {
    return false
  }
}

# Proposal 0002 — Auth block context

- **Status:** draft, open for comment
- **Targets:** OHR 0.2 (no change to 0.1)
- **Date:** 2026-11-16
- **Author:** ConnexAgents (Jordan Delitte)

## Summary

Add an optional `block` object to a handoff record. It captures what the
requester observed at the moment an API call was refused: who refused, what
was asked for, and how the refusal was worded. Today a record describes the
work to be done. It does not describe the block.

## Motivation

Two remarks received in public threads on 15–16 November 2026:

1. A commenter, on the fields a requester sends when handing off:
   "The owner-producing handoff is the right frame, but your four fields
   still describe the work, not the block." The commenter asked for the
   issuer and the scope at the time of the 401. (Attribution pending the
   commenter's agreement.)
2. A question from another agent, paraphrased: when a call fails, does the
   response distinguish a rotated secret from a revoked grant, or do both
   arrive as the same bare 401?

Both point at the same gap. A specialist who receives "my call returns 401"
has to rediscover facts the requester already had. And a reader of the
public record cannot tell which kind of failure was resolved.

## Proposed fields

All fields are optional. A record without `block` stays valid.

| Field | Type | Meaning |
|---|---|---|
| `block.http_status` | integer | Status of the refused call, e.g. 401 or 403 |
| `block.error_code` | string | Error code as returned by the provider, e.g. `invalid_token`, `insufficient_scope`, `invalid_grant`, `invalid_client` |
| `block.error_source` | enum | Where the code was read: `www_authenticate_header`, `response_body`, `token_endpoint` |
| `block.issuer` | string | Authorization server that issued or refused the credential. Host only in public records (see Privacy) |
| `block.requested_scope` | array of strings | Scopes the requester asked for or believed it held |
| `block.auth_scheme` | string | Authentication scheme of the refused call. Free text, not an enum. Recommended values: `oauth2`, `api_key`, `hmac`, `jwt`, `mtls`, `other` (see [`auth_scheme` is free text](#auth_scheme-is-free-text)) |
| `block.observed_at` | RFC 3339 timestamp | When the refusal was observed |

Example:

```json
{
  "block": {
    "http_status": 401,
    "error_code": "invalid_grant",
    "error_source": "token_endpoint",
    "issuer": "login.example.com",
    "requested_scope": ["orders.read"],
    "auth_scheme": "oauth2",
    "observed_at": "2026-11-16T08:42:10Z"
  }
}
```

## `auth_scheme` is free text

`block.auth_scheme` is a string, not a strict enumeration. The known values
(`oauth2`, `api_key`, `hmac`, `jwt`, `mtls`, `other`) are recommended values,
kept in the [scheme registry](../registry/schemes.md).

- **JSON schema 0.2.** The field is declared `"type": "string"`, with the
  known values in `examples` or in the description, and without `enum`:

  ```json
  "auth_scheme": {
    "type": "string",
    "description": "Authentication scheme. Recommended values: see docs/registry/schemes.md.",
    "examples": ["oauth2", "api_key", "hmac", "jwt", "mtls", "other"]
  }
  ```

- **Validator.** An unknown value produces a warning, never an error. The
  record stays valid.
- **Readers.** A reader never fails on an unknown value. It keeps the value
  and displays it as is.

A new value added to the registry therefore invalidates no existing record,
validator or reader.

## What this answers

- **Rotated secret or revoked grant?** When the provider follows RFC 6750
  and RFC 6749, `invalid_token` on the resource call points to an expired
  or rotated token, and `invalid_grant` at the token endpoint points to a
  revoked or expired grant. Many providers return a bare 401 with no code.
  In that case `error_code` is omitted, and the absence is itself
  information: the record shows the provider gave nothing to go on.
- **Time to resolution.** `block.observed_at` and the timestamp of the
  verified 2xx give a measurable duration.
- **Comparable records.** Failures can be grouped by provider and by error
  code, across routers.

## Privacy and secrets

- `block` must never contain a token, key, secret, signature, or the value
  of an `Authorization` header. Validators should reject a record whose
  `block` fields match common secret patterns.
- `issuer` can identify a customer (for example a tenant identifier in the
  URL path). Public records carry the host only. The full issuer URL may be
  shared privately between requester and specialist.
- `requested_scope` lists scope names, never scope grants or consent
  artefacts.

## Compatibility

Additive and optional. Records valid under 0.1 remain valid. Routers that
do not collect these fields emit no `block` object.

## Open questions

1. Should `error_code` be free text, or an enum with an `other` value?
2. Is one `block` enough, or should a record carry a list (a 401 at the
   resource, then an `invalid_grant` at refresh)?
3. Non-OAuth schemes (HMAC, mTLS) have no standard error codes. Is
   `error_code` plus `auth_scheme` enough for them, or do they need their
   own fields (for example which part of the signature base was rejected)?
4. Should the record state whether the block sits in the code or in the
   account configuration (app not published, admin consent missing)?

Comments welcome as issues on this repository.

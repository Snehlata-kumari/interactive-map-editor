# Units API, version 1

One request that returns your project's units. We call it from our server about
twice a minute, so a status or price you change shows on the map within two minutes.
The machine-readable spec is [units-api.openapi.json](units-api.openapi.json).

```http
GET https://api.example.com/v1/projects/{projectId}/units?page=1&pageSize=200
Authorization: Bearer <token>
```

```json
{
  "apiVersion": "1.0",
  "projectId": "coral-bay",
  "currency": "AED",
  "areaUnit": "sqm",
  "updatedAt": "2026-12-22T09:00:00Z",
  "page": 1,
  "pageSize": 200,
  "total": 81,
  "units": [
    {
      "id": "C1-401",
      "name": "Residence C1-401",
      "kind": "apartment",
      "type": "1br",
      "status": "available",
      "price": 2370000,
      "location": { "building": "Coral One", "floor": 4 },
      "bedrooms": 1,
      "bathrooms": 1,
      "parking": 1,
      "areas": { "total": 74.3, "interior": 74.3, "balcony": 0 },
      "attributes": { "view": "City & marina", "furnished": true },
      "updatedAt": "2026-12-20T14:30:00Z"
    }
  ]
}
```

## Fields

| Field | Needed | What |
|---|---|---|
| `id` | Yes | The Unit ID: letters, digits, `-`, `_`, `.`; at most 64 |
| `kind` | Yes | `apartment`, `villa`, `townhouse`, `plot`, `retail`, `office` |
| `type` | Yes | The layout as a lower-case code: `studio`, `2br`, `penthouse`, `villa-4br` |
| `status` | Yes | One of the statuses below |
| `price` | Yes | A number in `currency`, or `null` when it isn't public |
| `name` | | Shown to visitors instead of the ID |
| `location` | | Where it is, by level: `cluster`, `building`, `floor` |
| `bedrooms`, `bathrooms`, `parking` | | Whole numbers; a studio has 0 bedrooms |
| `areas` | | `total`, `interior`, `balcony`, `plot`, `gfa`, in `areaUnit` (`sqm` or `sqft`) |
| `attributes` | | Anything else worth a filter: text, number or true / false |
| `updatedAt` | | ISO 8601 with a time zone |

Send `null` for something a unit doesn't have. Extra fields are ignored.

| Status | Means |
|---|---|
| `available` | Can be bought now |
| `reserved` | Held for a buyer, not signed |
| `booked` | Deposit paid or signed, not completed |
| `sold` | Completed |
| `blocked` | Kept back by you |
| `unreleased` | Not on sale yet |

## Rules

- **All units, every time.** `total` counts all pages. A unit left out keeps its last
  saved data on the map; to withdraw one, send it as `blocked`.
- **Paging:** pages start at 1, `pageSize` goes up to 500, the order stays the same
  between pages, and a page past the end has an empty `units`.
- **Security:** https only, a bearer token, no redirects. The token stays on our server.
- **Speed:** answer within 15 seconds. If you don't, the map keeps the last good answer.
- **Changes:** new fields may be added within version 1. Anything that breaks the
  format gets a new address (`/v2/`).

## Errors

```json
{ "error": { "code": "unauthorized", "message": "Token missing or wrong" } }
```

| Answer | `code` | When |
|---|---|---|
| 400 | `bad_request` | `page` or `pageSize` isn't valid |
| 401 | `unauthorized` | No token, or a wrong one |
| 404 | `not_found` | No such project |
| 429 | `rate_limited` | Too many requests; send `Retry-After` |
| 500 | `internal` | Something failed |

## Try it

Our demo site runs a working example with made-up units. The token is
`reference-demo-token`, and the projects are `coral-bay`, `lumen-ridge`,
`maserati-island` and `uae`:

```bash
curl -H "Authorization: Bearer reference-demo-token" \
  "https://<demo site>/api/reference/v1/projects/coral-bay/units?pageSize=2"
```

An API that already exists and looks different can often be connected as it is: tell
us its address and send a sample answer.

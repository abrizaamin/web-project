# Whimsy Potli API — Member 2 endpoints

Categories, products (public side), shops (public side), wishlist, reviews and the gift planner.

Base URL (local): `http://localhost:5000`. From React use `api.get("/products")` (see `client/src/lib/api.js`).

**Rules:** success is `{ "data": ... }`, an error is `{ "error": { "message", "fields" } }`. Money is whole PKR. Ids are Mongo `_id`. The login cookie `wp_token` is sent automatically.

**Who:** **public** (no login) · **buyer** · **admin** (after the first password change)

**What buyers can see:** only products with status `approved` from shops with status `active`. This rule is in one place: `server/src/catalog/visible.js`.

## Categories — `/api/categories`
| Method | Path | Who | Body / Returns |
|---|---|---|---|
| GET | / | public | `[{ _id, slug, name, emoji, image, sortOrder, subCategories, detailFields, productCount }]` |
| GET | /:slug | public | one category |
| POST | / | admin | `name, slug?, emoji?, image?, sortOrder?, detailFields?, subCategories?` → 201 |
| PATCH | /:id | admin | `name?, emoji?, image?, sortOrder?, detailFields?` |
| DELETE | /:id | admin | 409 while any product uses it |
| POST | /:id/sub-categories | admin | `name, slug?, emoji?` → 201 |
| PATCH | /:id/sub-categories/:subSlug | admin | `name?, emoji?` |
| DELETE | /:id/sub-categories/:subSlug | admin | 409 while any product uses it |

A slug (`gift-baskets`) is made once and never changes, because products store it.

**Member 4:** save `product.category` and `product.subCategory` as slugs (`crochet`, not `Crochet`). `detailFields` are the labels to ask for in the product form.

## Products — `/api/products`
| Method | Path | Who | Returns |
|---|---|---|---|
| GET | / | public | `{ items, total, page, pages, limit }` |
| GET | /suggestions?q= | public | `{ categories, shops, products }` (2 letters or more) |
| GET | /:id | public | product with its shop; 404 if buyers can't see it |
| GET | /:id/similar?limit= | public | product cards ("You may also like") |

Query for `GET /` (all optional; a wrong value is ignored):

| Name | Meaning |
|---|---|
| `q` | search words; each word must match the title, description, sub category, category or shop name |
| `category`, `sub` | slugs |
| `shop` | shop id |
| `min`, `max` | price in PKR |
| `city` | delivers to this city |
| `rating` | 1 to 5, "this rating and above" |
| `stock` | `1` = in stock only |
| `list` | `best-sellers` = the 8 most sold products, `new-arrivals` = the 8 newest, `top-rated` = 4 stars or more. Works together with the other filters |
| `sort` | `relevance`, `newest`, `best-selling`, `top-rated`, `price-asc`, `price-desc` |
| `page`, `limit` | default 1 and 12, limit up to 48 |

Best sellers on the home page: `/api/products?list=best-sellers&limit=4`. (`sort` only changes the order; `list` decides which products are shown.)

**Delivery rule:** baked items (`isBakingItem`) go to Lahore only. Other items go to the cities in the shop's `deliveryCities`. A shop with no cities listed delivers everywhere at `defaultDeliveryFee`.

Seller and admin product routes are Member 4's and use the same `/api/products` address.

## Shops — `/api/shops`
| Method | Path | Who | Returns |
|---|---|---|---|
| GET | /?q=&category=&limit= | public | `[{ _id, name, slug, city, logo, description, isFeatured, categories, productCount, soldCount, ratingAvg, ratingCount }]` |
| GET | /:id | public | `{ shop, stats, groups }` (`shop.logo` and `shop.banner` are picture addresses), products grouped by category and sub category |

Order: featured shops first, then most sold. CNIC and bank details are never sent.

## Wishlist — `/api/wishlist` (buyer, own list only)
| Method | Path | Body / Returns |
|---|---|---|
| GET | / | product cards with `available: true`; a hidden product comes as `{ _id, title, available: false }` |
| GET | /ids | `["productId", ...]` |
| POST | / | `productId` → 201 (200 if already saved). Up to 200 products |
| DELETE | /:productId | `{ productId, saved: false }` |

## Reviews — `/api/reviews`
| Method | Path | Who | Body / Returns |
|---|---|---|---|
| GET | /?product=ID&page=&limit= | public | `{ summary: { average, count, stars }, items, total, page, pages }` |
| GET | /mine?product=ID | buyer | `{ canReview, message, review }` |
| POST | / | buyer | `productId, rating (1-5), text (5-600)` → 201 new, 200 updated, 403 not delivered yet |
| GET | /admin/all?show=&page= | admin | `show`: `all`, `visible`, `hidden` |
| PATCH | /:id | admin | `hidden: true / false` |
| DELETE | /:id | admin | – |

One review per buyer per product. Every change updates `ratingAvg` and `ratingCount` on the product. Hidden reviews don't count.

**Member 3:** a review needs an order with `userId`, `status: "Delivered"` and `items[].productId` in the model named `Order`. The check is in `server/src/reviews/review.service.js`.

## Gift planner — `/api/planner`
| Method | Path | Who | Body / Returns |
|---|---|---|---|
| POST | / | public | `budget (300-500000), city, occasion, recipient, ideas?` → `{ items }`, up to 4 |
| POST | /swap | public | same answers + `keep: [ids]`, `seen: [ids]` → `{ item }`; 409 if nothing fits |

- `city`: Lahore, Karachi, Islamabad, Faisalabad, Multan
- `occasion`: Birthday, Anniversary, Eid, Wedding, Thank you
- `recipient`: Mother, Friend, Sister, Husband / Wife, Colleague

Rule-based for now (points for matching words). The rules are in `server/src/planner/planner.js`.

## Demo data
`npm run seed` (accounts), then `npm run seed:catalog` (6 categories, 6 shops, 16 products, 7 reviews). Both are safe to run again.

## Postman
Import `server/postman/whimsy-potli-member2.postman_collection.json` and fill in `buyerPassword` and `adminPassword` under Variables. Don't commit the file with real passwords.

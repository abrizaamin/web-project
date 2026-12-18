# Whimsy Potli — handmade marketplace (MERN)

```
web-project/
├── legacy/   purani HTML/CSS/JS website (reference ke liye - DELETE NA KARO)
├── server/   Express + MongoDB API   ->  cd server && npm install && npm run dev   (port 5000)
└── client/   React + Vite frontend   ->  cd client && npm install && npm run dev   (port 5173)
```

- API document: `server/API-member1.md` (har member apne endpoints isi tarah likhe)
- Postman collection: `server/postman/`
- Environment: `server/.env.example` aur `client/.env.example` copy karke `.env` banao. **`.env` kabhi commit na karo.**
- Member 1 setup guide: `MEMBER1-GUIDE.md`

## Team rules (Phase 2 plan se)
- Har feature ki alag branch + Pull Request review.
- Sirf apne folders edit karo: `client/src/features/<module>` aur `server/src/<module>`.
- Shared files (layout, auth, API client, models) sirf owner ke zariye badlein.
- Response format: success `{ data }`, error `{ error: { message, fields } }`. Har route `/api` se shuru.
